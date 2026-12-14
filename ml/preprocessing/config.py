"""Central configuration for Phase 3 preprocessing (single source of truth)."""
from pathlib import Path

# ---- Paths (resolved from this file, so scripts work from any cwd) ----------
ML_DIR = Path(__file__).resolve().parents[1]
RAW_CSV = ML_DIR / "data" / "ai4i2020.csv"          # read-only, never written
PROCESSED_DIR = ML_DIR / "data" / "processed"
ARTIFACTS_DIR = ML_DIR / "artifacts"

# ---- Reproducibility ---------------------------------------------------------
RANDOM_STATE = 42
TEST_SIZE = 0.20

# ---- Columns -----------------------------------------------------------------
TARGET = "Machine failure"
ID_COLUMNS = ["UDI", "Product ID"]
LEAKAGE_COLUMNS = ["TWF", "HDF", "PWF", "OSF", "RNF"]   # failure-mode flags
NUMERIC_FEATURES = [
    "Air temperature [K]",
    "Process temperature [K]",
    "Rotational speed [rpm]",
    "Torque [Nm]",
    "Tool wear [min]",
]
CATEGORICAL_FEATURE = "Type"
TYPE_ORDER = ["L", "M", "H"]                          # explicit ordinal order
FEATURES = NUMERIC_FEATURES + [CATEGORICAL_FEATURE]   # raw feature order

# ---- Imbalance handling (training data only) ----------------------------------
SMOTE_SAMPLING_STRATEGY = 1.0   # minority:majority ratio after resampling
SMOTE_K_NEIGHBORS = 5

# ---- Output files ------------------------------------------------------------
TRAIN_RAW = PROCESSED_DIR / "train_raw.csv"           # selected features + target
TEST_RAW = PROCESSED_DIR / "test_raw.csv"
X_TRAIN = PROCESSED_DIR / "X_train.csv"
X_TEST = PROCESSED_DIR / "X_test.csv"
Y_TRAIN = PROCESSED_DIR / "y_train.csv"
Y_TEST = PROCESSED_DIR / "y_test.csv"
X_TRAIN_SMOTE = PROCESSED_DIR / "X_train_smote.csv"
Y_TRAIN_SMOTE = PROCESSED_DIR / "y_train_smote.csv"

PREPROCESSOR = ARTIFACTS_DIR / "preprocessor.joblib"
FEATURE_NAMES = ARTIFACTS_DIR / "feature_names.json"
CLASS_WEIGHTS = ARTIFACTS_DIR / "class_weights.json"
METADATA = ARTIFACTS_DIR / "preprocessing_metadata.json"
INCONSISTENT_AUDIT = ARTIFACTS_DIR / "inconsistent_records_audit.csv"
INCONSISTENT_SUMMARY = ARTIFACTS_DIR / "inconsistent_records_summary.json"
