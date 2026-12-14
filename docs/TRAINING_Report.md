# PREDICTX AI: Phase 4 Model Training & Evaluation Report

**Dataset:** AI4I 2020 (`ml/data/ai4i2020.csv`, SHA-256 `dc6630cd9b1f0f853922fad78a1b6436570d3f1ec863f1dd5c4340ac56bc8a8e`)
**Splits:** `train_raw.csv` (8,000 rows: 7,729 negative / 271 positive) and untouched `test_raw.csv` (2,000 rows: 1,932 negative / 68 positive)
**Environment:** Python 3.13.7, `scikit-learn==1.10.0`, `imbalanced-learn==0.14.2`, `xgboost==3.4.1`

---

## 1. Leakage-Free Methodology

- **Training & Tuning:** All 4 model families (Logistic Regression, Decision Tree, Random Forest, XGBoost) and both imbalance strategies (`class_weight` vs. in-fold `SMOTENC`) were tuned using **5-fold Stratified Cross-Validation** on `ml/data/processed/train_raw.csv` (`index_col="row_id"`).
- **In-Fold Preprocessing & Resampling:** `build_preprocessor()` (and `SMOTENC` with `categorical_features=[5]` for `Type`) were executed strictly inside each CV fold via `Pipeline` / `imblearn.pipeline.Pipeline`.
- **Model Selection:** Selected strictly by highest 5-fold CV `PR-AUC` (`average_precision`).
- **Threshold Tuning:** Baseline `0.50` kept; an alternative threshold (`0.72`) was derived solely from training-set out-of-fold (OOF) predicted probabilities maximizing OOF `F1`.
- **Test-Set Protection:** `test_raw.csv` was evaluated **once** by the single CV-selected model (`ml/evaluation/evaluate_selected.py`) without altering model, hyperparameters, or threshold.

---

## 2. 5-Fold Stratified Cross-Validation Results (`train_raw.csv`)

| Model | Strategy | CV PR-AUC (mean ± std) | CV ROC-AUC | CV F1 | CV Precision | CV Recall |
|---|---|---:|---:|---:|---:|---:|
| **XGBoost** | `class_weight` | **0.7915 ± 0.0512** | 0.9686 | 0.7242 | 0.7125 | 0.7380 |
| XGBoost | `smotenc` | 0.7894 ± 0.0307 | 0.9698 | 0.6695 | 0.5721 | 0.8082 |
| Random Forest | `class_weight` | 0.7586 ± 0.0483 | 0.9680 | 0.6983 | 0.7264 | 0.6756 |
| Random Forest | `smotenc` | 0.7266 ± 0.0271 | 0.9690 | 0.5958 | 0.4718 | 0.8117 |
| Decision Tree | `class_weight` | 0.6735 ± 0.0313 | 0.9185 | 0.4785 | 0.3339 | 0.8524 |
| Decision Tree | `smotenc` | 0.5575 ± 0.0411 | 0.9210 | 0.4995 | 0.3690 | 0.7783 |
| Logistic Regression | `class_weight` | 0.4476 ± 0.0249 | 0.8967 | 0.2326 | 0.1361 | 0.8008 |
| Logistic Regression | `smotenc` | 0.4349 ± 0.0126 | 0.8915 | 0.2365 | 0.1394 | 0.7822 |

**Selected Model:** `xgboost` (`class_weight`, `scale_pos_weight = 28.5203`) with hyperparameters:
`learning_rate=0.1`, `max_depth=7`, `n_estimators=200`, `subsample=1.0`.

---

## 3. Single Untouched Test-Set Evaluation (`test_raw.csv`, 2,000 rows)

| Threshold Source | Threshold | PR-AUC | ROC-AUC | Precision | Recall | F1 | Confusion Matrix (`TN / FP / FN / TP`) | False Negatives |
|---|---:|---:|---:|---:|---:|---:|---|---:|
| Default Baseline | `0.50` | 0.8296 | 0.9714 | 0.7391 | 0.7500 | 0.7445 | `1914 / 18 / 17 / 51` | 17 |
| Training OOF-Tuned | `0.72` | 0.8296 | 0.9714 | 0.8500 | 0.7500 | 0.7969 | `1923 / 9 / 17 / 51` | 17 |

---

## 4. Predictive Feature Importances (XGBoost Gain)

> **Disclaimer:** Feature importance reflects predictive association in this dataset only and **does not prove physical root causes** of machine failure.

| Feature | Importance |
|---|---:|
| `Rotational speed [rpm]` | 0.3681 |
| `Torque [Nm]` | 0.2675 |
| `Tool wear [min]` | 0.2263 |
| `Air temperature [K]` | 0.0558 |
| `Process temperature [K]` | 0.0451 |
| `Type` | 0.0373 |

---

## 5. Saved Artifacts & Verification

- Model: `ml/saved_models/best_model.joblib`
- Metadata: `ml/saved_models/model_metadata.json`
- CV Comparison: `ml/evaluation/cv_comparison.csv`
- Evaluation Report: `ml/evaluation/evaluation_report.json`
- Verification Tests: `tests/ml/test_training_pipeline.py` (4/4 passed)
