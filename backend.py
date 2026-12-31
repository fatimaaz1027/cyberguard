"""Cyber Guard FastAPI backend (http://127.0.0.1:8000).

Connects trained Classical ML model artifacts (XGBoost 15-class multiclass winner
+ SHAP TreeExplainer) to the frontend at ./frontend/.
"""

import joblib
import numpy as np
import pandas as pd
import shap
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sklearn.model_selection import train_test_split

app = FastAPI(title="Cyber Guard API", version="1.0.0")

# Allow local frontend (file:// or http://localhost / http://127.0.0.1) to call this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# === Load trained ML artifacts & test split ===
print("Loading CyberGuard model and dataset...")
xgb_mc = joblib.load("xgb_multiclass_model.joblib")
le = joblib.load("label_encoder.joblib")
import os
import urllib.request

PARQUET_PATH = "CyberGuard_cleaned.parquet"
PARQUET_URL = os.environ.get("PARQUET_URL", "")

if not os.path.exists(PARQUET_PATH) and PARQUET_URL:
    print("Downloading full CyberGuard_cleaned.parquet from Hugging Face...")
    urllib.request.urlretrieve(PARQUET_URL, PARQUET_PATH)
    print("Download complete!")
df_clean = pd.read_parquet("CyberGuard_cleaned.parquet")

X = df_clean.drop(columns=["Label"])
y_multi = le.transform(df_clean["Label"])

_, X_test_mc, _, y_test_mc = train_test_split(
    X, y_multi, test_size=0.2, random_state=42, stratify=y_multi
)

explainer = shap.TreeExplainer(xgb_mc)

# Precompute exact class distribution and example test indices once at startup
_class_counts = df_clean["Label"].value_counts()
_total_clean_rows = int(len(df_clean))
CLASS_EXAMPLES = {}
for _cls_id, _cls_name in enumerate(le.classes_):
    _matches = np.where(y_test_mc == _cls_id)[0]
    if len(_matches) > 0:
        CLASS_EXAMPLES[str(_cls_name)] = int(_matches[0])

CLASS_DISTRIBUTION = [
    {
        "label": str(label),
        "count": int(count),
        "percent": round(float(count) / _total_clean_rows * 100, 4),
        "example_row_idx": CLASS_EXAMPLES.get(str(label)),
    }
    for label, count in _class_counts.items()
]

print(f"Ready! Loaded {len(X_test_mc):,} test flows across {len(le.classes_)} classes.")

DATASET_STATS = {
    "name": "CICIDS2017 (cleaned)",
    "source": "Canadian Institute for Cybersecurity",
    "raw_rows": 2_830_743,
    "cleaned_unique_rows": 2_520_798,
    "features": 69,
    "attack_classes": 15,
}

MODEL_RESULTS = {
    "project_type": "Classical ML",
    "binary": {
        "winner": {
            "model": "LightGBM",
            "macro_f1": 0.9985,
            "precision": 0.9965,
            "recall": 0.9984,
            "fp": 296,
            "fn": 140,
            "time_seconds": 46.56,
        },
        "baselines": [
            {"model": "Decision Tree", "macro_f1": 0.9968, "fn": 517},
            {"model": "Random Forest", "macro_f1": 0.9979, "fn": 347},
            {"model": "XGBoost", "macro_f1": 0.9982, "fn": 212},
        ],
    },
    "multiclass": {
        "num_classes": 15,
        "winner": {
            "model": "XGBoost",
            "macro_f1": 0.8579,
            "weighted_f1": 0.9988,
            "train_accuracy": 0.9990,
            "test_accuracy": 0.9988,
            "train_macro_f1": 0.9209,
            "train_weighted_f1": 0.9989,
            "zero_f1_classes": 0,
        },
        "baselines": [
            {
                "model": "Default LightGBM",
                "macro_f1": 0.2566,
                "zero_f1_classes": 9,
            }
        ],
    },
}


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "cyber-guard-api",
        "model": "XGBoost Multiclass (15 classes)",
        "test_samples": len(X_test_mc),
    }


@app.get("/dataset")
def get_dataset_stats():
    return DATASET_STATS


@app.get("/dataset-summary")
def get_dataset_summary():
    return {
        **DATASET_STATS,
        "test_samples": len(X_test_mc),
        "classes": CLASS_DISTRIBUTION,
        "class_examples": CLASS_EXAMPLES,
    }


def _severity_for(pred_label: str, confidence: float) -> str:
    if pred_label == "BENIGN":
        return "None"
    high_impact = ("DDoS", "DoS", "Heartbleed", "Infiltration", "Bot")
    if any(k.lower() in pred_label.lower() for k in high_impact) and confidence >= 95.0:
        return "Critical"
    return "Critical" if confidence >= 97.0 else "High"


@app.get("/sample-alerts")
def get_sample_alerts(limit: int = 12):
    limit = max(1, min(int(limit), 50))
    chosen = []
    seen_idx = set()

    # Prefer a diverse mix across attack classes first, plus BENIGN flows
    preferred = [
        lbl for lbl in le.classes_ if str(lbl) != "BENIGN"
    ]
    for lbl in preferred:
        if len(chosen) >= max(1, limit - 2):
            break
        idx = CLASS_EXAMPLES.get(str(lbl))
        if idx is not None and idx not in seen_idx:
            chosen.append(idx)
            seen_idx.add(idx)

    # Fill remaining slots with BENIGN and then sequential test indices
    benign_ids = np.where(le.classes_ == "BENIGN")[0]
    if len(benign_ids) > 0:
        benign_rows = np.where(y_test_mc == benign_ids[0])[0]
        for idx in benign_rows[:3]:
            if len(chosen) >= limit:
                break
            i = int(idx)
            if i not in seen_idx:
                chosen.append(i)
                seen_idx.add(i)

    for i in range(len(X_test_mc)):
        if len(chosen) >= limit:
            break
        if i not in seen_idx:
            chosen.append(i)
            seen_idx.add(i)

    batch = X_test_mc.iloc[chosen]
    probs_all = xgb_mc.predict_proba(batch)
    alerts = []
    for pos, row_idx in enumerate(chosen):
        probs = probs_all[pos]
        pred_id = int(np.argmax(probs))
        pred_label = str(le.classes_[pred_id])
        true_label = str(le.classes_[int(y_test_mc[row_idx])])
        confidence = round(float(probs[pred_id] * 100), 2)
        alerts.append(
            {
                "row_idx": int(row_idx),
                "status": "BENIGN" if pred_label == "BENIGN" else "ATTACK",
                "predicted_class": pred_label,
                "confidence": confidence,
                "true_label": true_label,
                "severity": _severity_for(pred_label, confidence),
            }
        )

    return {"total": len(alerts), "alerts": alerts}


@app.get("/models")
def get_model_results():
    return MODEL_RESULTS


@app.get("/predict/{row_idx}")
def predict_flow(row_idx: int):
    if row_idx < 0 or row_idx >= len(X_test_mc):
        raise HTTPException(
            status_code=400,
            detail=f"row_idx must be between 0 and {len(X_test_mc) - 1}",
        )

    single_row = X_test_mc.iloc[[row_idx]]
    true_id = int(y_test_mc[row_idx])
    true_label = str(le.classes_[true_id])

    probs = xgb_mc.predict_proba(single_row)[0]
    pred_id = int(np.argmax(probs))
    pred_label = str(le.classes_[pred_id])
    confidence = round(float(probs[pred_id] * 100), 2)

    exp_vals = explainer(single_row)[0, :, pred_id]
    values = exp_vals.values
    names = list(X_test_mc.columns)
    top_idx = np.argsort(np.abs(values))[::-1][:5]

    reasons = [
        {
            "feature": names[i],
            "value": round(float(single_row.iloc[0, i]), 2),
            "shap_impact": round(float(values[i]), 3),
        }
        for i in top_idx
    ]

    return {
        "row_idx": row_idx,
        "status": "BENIGN" if pred_label == "BENIGN" else "ATTACK",
        "predicted_class": pred_label,
        "confidence": confidence,
        "true_label": true_label,
        "reasons": reasons,
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("backend:app", host="127.0.0.1", port=8000, reload=True)