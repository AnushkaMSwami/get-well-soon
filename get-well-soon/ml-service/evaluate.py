import os
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import StratifiedKFold, cross_val_predict

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_PATH = os.path.join(BASE_DIR, "data", "symptoms_disease.csv")


def evaluate():
    df = pd.read_csv(DATA_PATH)
    feature_cols = [c for c in df.columns if c not in ("disease", "recommended_speciality")]
    X = df[feature_cols]
    y = df["disease"]

    clf = RandomForestClassifier(n_estimators=120, random_state=42)
    cv = StratifiedKFold(n_splits=4, shuffle=True, random_state=42)
    y_pred = cross_val_predict(clf, X, y, cv=cv)

    acc = accuracy_score(y, y_pred)
    labels = sorted(y.unique())
    cm = confusion_matrix(y, y_pred, labels=labels)

    print(f"Cross-Validated Accuracy: {acc:.4f}")
    print("\nClassification Report:")
    print(classification_report(y, y_pred, zero_division=0))
    print("Confusion Matrix (rows=true, cols=pred):")
    print(pd.DataFrame(cm, index=labels, columns=labels))


if __name__ == "__main__":
    evaluate()
