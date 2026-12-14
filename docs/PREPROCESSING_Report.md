# PREDICTX AI: Phase 3 Preprocessing Report

**Dataset:** AI4I 2020 (`ml/data/ai4i2020.csv`, 10,000 rows × 14 columns, SHA-256 `dc6630cd…`)
**Scope:** Data preparation only. No machine learning model was trained.
**Status:** Executed and verified on Python 3.12.3 (Linux). The PowerShell commands and Python 3.13 have **not** been executed or verified (see Section 10).

---

## 1. Summary

| Item | Result |
|---|---|
| Target | `Machine failure` |
| Features kept (6) | Air temperature [K], Process temperature [K], Rotational speed [rpm], Torque [Nm], Tool wear [min], `Type` |
| Columns excluded (7) | `UDI`, `Product ID`, `TWF`, `HDF`, `PWF`, `OSF`, `RNF` |
| Split | Stratified 80/20, `random_state=42` → train 8,000 / test 2,000 |
| Failures | Full 339 (3.39%), train 271 (3.3875%), test 68 (3.40%) |
| Encoding | `Type` → ordinal L=0, M=1, H=2 |
| Scaling | `StandardScaler` on the 5 numeric features, fitted on train only |
| Imbalance | Balanced class weights (computed from train) **and** SMOTENC-resampled train set (7,729 : 7,729) |
| Inconsistent records | All 27 kept with original labels, flagged in an audit file |
| Verification | 26 / 26 checks passed |

## 2. Feature Selection

- **Target:** `Machine failure`.
- **Excluded identifiers:** `UDI`, `Product ID` (row identifiers, not predictive).
- **Excluded to prevent target leakage:** `TWF`, `HDF`, `PWF`, `OSF`, `RNF`. These failure-mode flags describe the failure outcome and would not be known before a failure occurs. Of the 10,000 rows, 9,973 are consistent between the flags and the target (Section 3), so including the flags would hand the model most of the answer.
- **Retained:** the five numeric sensor features and `Type`.

## 3. Investigation of the 27 Inconsistent Records

Definitions (computed from the five flags, which are not model features):

- **Failure without mode:** `Machine failure = 1` and all five flags are 0.
- **Mode without failure:** `Machine failure = 0` and at least one flag is 1.

### Findings (all verified from the data)

| Group | Count | Details |
|---|---|---|
| Failure without mode | 9 | 9 of 339 positives (2.65%); Type: L 4, M 4, H 1 |
| Mode without failure | 18 | All 18 have `RNF = 1` and no other flag; Type: L 12, M 2, H 4 |
| Total | 27 | 0.27% of the dataset |

- `RNF = 1` occurs in 19 rows; only 1 of them has `Machine failure = 1`.
- Mean sensor z-scores (vs. the whole population):
  - Failure without mode: between -0.17 and +0.17 SD on all five sensors (rpm -0.174, torque +0.171, air temp +0.164, tool wear +0.146, process temp +0.131).
  - Mode without failure: air temp +0.381, process temp +0.505, rpm -0.275, torque +0.355, tool wear +0.188.
  - With only 9 and 18 rows these differences are small and not enough to say the rows are mislabelled or genuinely different.
- Split assignment: 21 in train (7 + 14), 6 in test (2 + 4).

### Handling strategy: keep, flag, do not relabel

1. **All 27 rows are kept in the dataset with their original `Machine failure` labels.** Nothing is deleted or relabelled.
2. **Each row is recorded** in `ml/artifacts/inconsistent_records_audit.csv` (row id, IDs, sensors, label, flags, `data_quality_flag`, split) with a summary in `inconsistent_records_summary.json`.
3. **The flag is never used as a model feature** (it is derived from the excluded leakage columns).
4. **The test set keeps the original labels** so evaluation reflects the target exactly as provided.

### Justification

- **No evidence supports a correction.** The data alone cannot tell whether the target or the flag is wrong for these rows. Relabelling would replace the source label with an unverified assumption (for example, the 18 would turn into positives, 339 → 357).
- **Deleting costs minority data.** The 9 failures are 2.65% of all positives in a dataset with few positives.
- **The impact is small and bounded.** 27 rows are 0.27% of the data, and the audit file makes the decision reversible.
- **It is reproducible.** The flagging is deterministic code (`ml/preprocessing/inconsistent_records.py`).

### Limitation and follow-up

If these rows are label noise, the 21 in the training set may slightly hurt training. This was **not tested**. A sensitivity experiment is recommended in Phase 4: train with and without these rows (use `row_id` in the audit file) and compare on the unchanged test set.

## 4. Stratified Train-Test Split

- `train_test_split(test_size=0.20, stratify=y, random_state=42)` on the six selected features.
- Test set: 2,000 rows (1,932 normal, 68 failures = 3.40%). Train: 8,000 rows (7,729 normal, 271 failures = 3.3875%). Full data: 3.39%.
- The split is done **before** any fitting, so no statistics leak from the test set.
- The test set is never resampled or modified.
- A separate validation set was not created. Use stratified cross-validation on the training data in Phase 4, with resampling inside each training fold only.

## 5. Encoding `Type`

- `OrdinalEncoder` with an explicit order: L=0, M=1, H=2 (unknown categories raise an error).
- Rationale: the EDA showed failure rates falling monotonically across L → M → H (3.92%, 2.77%, 2.09%), and a single column keeps SMOTENC valid (it generates only the existing codes 0/1/2).
- Trade-off: ordinal coding assumes equal spacing between levels. If a linear model suffers from this, one-hot encoding is an alternative to test in Phase 4.

## 6. Scaling

- `StandardScaler` on the five numeric features, fitted on the training set only, then applied to the test set.
- `Type` is not scaled (codes 0 to 2).
- Tree-based models do not need scaling, but the scaled data is harmless for them. The unscaled split is also saved (`train_raw.csv`, `test_raw.csv`).
- Median / most-frequent imputers are included in the pipeline as a safety net for future inference data. The training data has no missing values, so they change nothing here.

## 7. Class Imbalance (training data only)

Two options are prepared; neither has been evaluated.

| Option | Artifact | Use |
|---|---|---|
| Class weights | `class_weights.json`: weight 0 = 0.5175, weight 1 = 14.7601; `scale_pos_weight` = 28.52 | Pass to the estimator with `X_train.csv` |
| SMOTENC | `X_train_smote.csv`, `y_train_smote.csv`: 15,458 rows (7,729 : 7,729) | Train on this, evaluate on the untouched test set |

- SMOTENC runs on the scaled training features with `Type` as categorical, `k_neighbors=5`, `random_state=42`, `sampling_strategy=1.0`.
- 7,458 synthetic failure rows are appended after the 8,000 original rows.
- The ratio of 1.0 is a default, not a tuned value. For Phase 4, prefer applying resampling inside cross-validation folds using the raw splits and the saved pipeline, because the pre-resampled file is convenient but should not be used for cross-validation.

## 8. Pipeline and Leakage Prevention

`ml/preprocessing/pipeline.py` builds one `ColumnTransformer` (numeric: impute → scale; `Type`: impute → ordinal encode). Controls:

- Fitted on `X_train` only; `X_test` only transformed.
- Class weights computed from `y_train` only.
- SMOTENC applied to training data only; test rows never appear in it (verified).
- Excluded columns never enter any feature matrix (verified).
- Original CSV is opened read-only; its SHA-256 is recorded and re-checked.

## 9. Output Files

| Path | Content |
|---|---|
| `ml/preprocessing/config.py` | Paths, seed, columns, SMOTE settings |
| `ml/preprocessing/inconsistent_records.py` | Flagging, summary, audit |
| `ml/preprocessing/pipeline.py` | Preprocessor, class weights, SMOTENC |
| `ml/preprocessing/run_preprocessing.py` | Workflow orchestrator |
| `ml/preprocessing/verify_preprocessing.py` | Verification checks |
| `ml/requirements.txt` | Pinned dependencies |
| `ml/data/processed/train_raw.csv`, `test_raw.csv` | Unscaled selected features + target (index `row_id`) |
| `ml/data/processed/X_train.csv`, `X_test.csv`, `y_train.csv`, `y_test.csv` | Model-ready data |
| `ml/data/processed/X_train_smote.csv`, `y_train_smote.csv` | Resampled training set |
| `ml/artifacts/preprocessor.joblib` | Fitted pipeline |
| `ml/artifacts/feature_names.json`, `class_weights.json`, `preprocessing_metadata.json` | Reference artifacts |
| `ml/artifacts/inconsistent_records_audit.csv`, `inconsistent_records_summary.json` | Inconsistency documentation |

`preprocessor.joblib` is tied to the scikit-learn version used (1.9.1); load it with the same version.

## 10. Execution and Verification Status

- **Executed and verified:** the workflow and verify script ran on **Python 3.12.3 (Linux)** with numpy 2.5.4, pandas 3.0.6, scikit-learn 1.9.1, imbalanced-learn 0.14.2, joblib 1.6.0. Result: **26/26 checks passed.**
- **Not verified:** Python 3.13 (the libraries are expected to work, but this was not run), and the PowerShell commands (they were not executed on Windows). Please run them and check the verify output.

### PowerShell commands (from the project root)

```powershell
python --version                      # expect 3.13.x
python -m venv .venv
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass   # only if activation is blocked
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r ml\requirements.txt
python -m ml.preprocessing.run_preprocessing
python -m ml.preprocessing.verify_preprocessing
if ($LASTEXITCODE -eq 0) { "All checks passed" } else { "Checks FAILED" }
Get-FileHash ml\data\ai4i2020.csv -Algorithm SHA256   # compare with the hash below
```

SHA-256 of the CSV supplied here: `dc6630cd9b1f0f853922fad78a1b6436570d3f1ec863f1dd5c4340ac56bc8a8e`. If your local file gives a different hash, the verify script still compares against the hash recorded at run time, but the counts in this report apply to the file used here.

## 11. Verification Checks (`verify_preprocessing.py`)

| Area | Checks | Result observed |
|---|---|---|
| Feature columns | Exactly 5 sensors + `Type` in all matrices; no ID, flag or target column | Pass |
| Target distribution | Sizes 8,000/2,000; failure rates within 0.1 pp of full; counts add up; SMOTE set balanced | 3.39% / 3.3875% / 3.40%; pass |
| Leakage prevention | Disjoint indices; scaler mean equals train mean (not full mean); train mean 0 / std 1; test not centred; test rows absent from SMOTE set; saved preprocessor reproduces `X_test` | Pass |
| Missing values | Zero NaNs in all 8 saved datasets | 0 NaNs |
| Saved artifacts | 14 files present, non-empty, preprocessor loads | Pass |
| Inconsistent records | 27 documented (9 + 18), all retained, labels unchanged | Pass |
| Reproducibility | Re-split with seed 42 gives the same indices; original CSV hash unchanged | Pass |

## 12. Notes for Phase 4

1. Choose between class weights and SMOTENC by cross-validation, with resampling inside folds.
2. Report recall, precision, F1 and PR-AUC, not accuracy alone.
3. Run the sensitivity experiment on the 27 inconsistent rows.
4. The correlated pairs from the EDA (temperatures; speed and torque) were not altered here; compare models with and without one member of each pair if needed.
5. The 418 rotational-speed and 69 torque outliers were not removed.
