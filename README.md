
 # PREDICTX AI
### Predict Before It Fails.

**An AI-powered predictive maintenance platform that identifies potential machine failure risks using sensor data and explainable machine learning.**

PREDICTX AI helps maintenance teams identify potentially abnormal machine operating conditions, assess failure risk, and make more informed maintenance decisions.

## Live Demo

- **Frontend:** https://predictx-ai-mu.vercel.app/
- **Backend:** https://predictx-ai-0er7.onrender.com
- **GitHub:** https://github.com/nandisneha20005-max/PREDICTX-AI

## Problem Statement

**Prediction of System Failures ” Predictive Maintenance**

Unexpected equipment failures can cause production downtime, operational disruption, and maintenance costs.

PREDICTX AI addresses this challenge by using historical machine sensor readings and machine learning to estimate failure probability and identify machines that may require attention.

## Key Features

- **Interactive Dashboard:** Machine health overview, risk indicators, and prediction activity.
- **AI Failure Prediction:** XGBoost-based machine failure prediction.
- **Explainable AI (SHAP):** Feature-level contributions that help users understand the model's prediction.
- **Manual Prediction:** Enter machine sensor readings and evaluate failure risk.
- **Batch Prediction:** Upload CSV files and evaluate multiple machine records.
- **Machine Management:** View and manage machine records.
- **Prediction History:** Review previously generated predictions.
- **Alert Management:** View and acknowledge maintenance alerts.
- **Maintenance Tracking:** Record and review maintenance activities.
- **Analytics:** Visualize prediction trends and machine risk information.
- **Secure Backend Proxy:** Server-side API key handling and same-origin protection for mutating requests.

## Technology Stack

| Layer | Technologies |
|---|---|
| Machine Learning | Python, Pandas, NumPy, Scikit-learn, XGBoost, SHAP |
| Backend | FastAPI, Pydantic, SQLAlchemy |
| Frontend | Next.js, React, TypeScript, Tailwind CSS |
| Database | PostgreSQL, Neon |
| Deployment | Vercel, Render |
| Testing | Pytest, TypeScript, ESLint |

## Machine Learning

**Dataset:** AI4I 2020 Predictive Maintenance Dataset.

The project uses six input features:

- Air temperature
- Process temperature
- Rotational speed
- Torque
- Tool wear
- Product type

Failure-mode flags are excluded from the model inputs to avoid target leakage.

### Model

- Selected algorithm: XGBoost
- Training/test split: 80% / 20%
- Stratified splitting with random state 42
- Training-only SMOTENC applied to address class imbalance
- Classification threshold: 0.72, selected using out-of-fold training predictions

### Test Set Performance

| Metric | Result |
|---|---:|
| PR-AUC | 0.8296 |
| ROC-AUC | 0.9714 |
| Precision | 0.85 |
| Recall | 0.75 |
| F1-score | 0.7969 |

These metrics are from the held-out AI4I test split, not from real factory operations.

## Explainable AI ” SHAP

PREDICTX AI integrates SHAP (SHapley Additive exPlanations) to show how individual input features contribute to a prediction.

The explanation panel displays:
- Feature names and input values.
- Positive and negative feature contributions.
- Base value and prediction explanation.
- Relative contribution magnitude.

SHAP contributions are expressed in raw-margin/log-odds space. They are not probability percentages and do not establish causal relationships.

## System Architecture

![PREDICTX AI System Architecture](docs/architecture.png)
               v
       
  

## Running Locally

### Prerequisites

- Python 3.13
- Node.js and npm
- PostgreSQL connection

### 1. Clone the repository

```bash
git clone https://github.com/nandisneha20005-max/PREDICTX-AI.git
cd PREDICTX-AI
```

### 2. Set up the Python environment

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 3. Configure environment variables

Create the required local environment files using the supplied `.env.example` files.

Configure the backend database connection and API key, and configure the frontend backend URL and server-side API key.

Never commit real credentials or environment files.

### 4. Start the backend

From the project root:

```powershell
python -m uvicorn backend.app.main:app --reload
```

Backend health endpoint:

`http://127.0.0.1:8000/api/health`

Local API documentation:

`http://127.0.0.1:8000/docs`

### 5. Start the frontend

Open another terminal:

```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

Open:

`http://localhost:3000`

## Testing

Run the backend test suite from the project root:

```powershell
.\.venv\Scripts\python.exe -m pytest tests -q
```

Latest verified result: **33 passed, 0 failed.**

Frontend verification also includes TypeScript checks, ESLint, and a production build.

## Limitations and Responsible Use

- The AI4I 2020 dataset is a synthetic benchmark dataset.
- The model has not been validated on real industrial machine data.
- The platform currently evaluates submitted sensor readings; it does not claim to receive live factory sensor feeds.
- Predicted probabilities are model estimates, not guaranteed failure forecasts.
- SHAP explanations show model contributions, not causal root causes.
- Maintenance recommendations should be reviewed by qualified engineering personnel.

PREDICTX AI is an educational and demonstration project and should support, not replace, professional engineering inspection and maintenance decisions.

## Project Status

**Implemented and deployed.**

The full-stack application, XGBoost prediction pipeline, SHAP explanations, database integration, security controls, and production deployment have been implemented and tested.


## Machine Learning Workflow

PREDICTX AI uses the AI4I 2020 Predictive Maintenance Dataset containing 10,000 records.

### Workflow

1. **Data Collection:** Load the AI4I 2020 dataset.
2. **Exploratory Data Analysis:** Inspect data quality, distributions, class imbalance, and feature relationships.
3. **Preprocessing:** Clean and prepare the six input features.
4. **Train-Test Split:** Perform a stratified 80:20 split using random state 42.
5. **Class Balancing:** Apply SMOTENC only to the training data. Keep the test data untouched.
6. **Model Training:** Train and evaluate the XGBoost classifier.
7. **Threshold Selection:** Select the classification threshold of 0.72 using out-of-fold training predictions.
8. **Final Evaluation:** Evaluate the selected model on the held-out test set.
9. **Prediction and Explainability:** Generate failure-risk predictions and SHAP-based feature explanations.

### Held-Out Test Results

| Metric | Result |
|---|---:|
| PR-AUC | 0.8296 |
| ROC-AUC | 0.9714 |
| Precision | 0.85 |
| Recall | 0.75 |
| F1-score | 0.7969 |



**Note:** These results are from the AI4I 2020 benchmark test set. The dataset is synthetic, and the model has not been validated on real factory sensor data.

---

**PREDICTX AI - Predict Before It Fails.**
## Application Screenshots

### Dashboard

![PREDICTX AI Dashboard](docs/screenshots/dashboard.webp)
### Batch Prediction

Upload a CSV file and generate predictions for multiple machine records.

![PREDICTX AI Batch Prediction](docs/screenshots/batch-prediction.webp)

### SHAP Explainability

Understand how individual sensor features contribute to the model's prediction.

![PREDICTX AI SHAP Explanation](docs/screenshots/shap-explanation.webp)