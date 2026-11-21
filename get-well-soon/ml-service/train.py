import os
import joblib
import pandas as pd
from sklearn.ensemble import RandomForestClassifier

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_PATH = os.path.join(BASE_DIR, "data", "symptoms_disease.csv")
MODEL_DIR = os.path.join(BASE_DIR, "models")
os.makedirs(MODEL_DIR, exist_ok=True)


def train():
    df = pd.read_csv(DATA_PATH)
    feature_cols = [c for c in df.columns if c not in ("disease", "recommended_speciality")]
    X = df[feature_cols]
    y = df["disease"]

    speciality_map = (
        df[["disease", "recommended_speciality"]]
        .drop_duplicates()
        .set_index("disease")["recommended_speciality"]
        .to_dict()
    )

    clf = RandomForestClassifier(n_estimators=120, random_state=42)
    clf.fit(X, y)

    artifact = {
        "model": clf,
        "features": feature_cols,
        "speciality_map": speciality_map,
    }
    out_path = os.path.join(MODEL_DIR, "disease_rf.joblib")
    joblib.dump(artifact, out_path)
    print(f"Trained RandomForestClassifier on {len(df)} samples and saved to {out_path}")


if __name__ == "__main__":
    train()
