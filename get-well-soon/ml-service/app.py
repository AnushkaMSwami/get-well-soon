import math
import os
import joblib
import pandas as pd
from flask import Flask, jsonify, request
from train import train

app = Flask(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, "models", "disease_rf.joblib")

if not os.path.exists(MODEL_PATH):
    train()

ARTIFACT = joblib.load(MODEL_PATH)
MODEL = ARTIFACT["model"]
FEATURES = ARTIFACT["features"]
SPECIALITY_MAP = ARTIFACT["speciality_map"]

CITY_COORDS = {
    "Mumbai": (19.0760, 72.8777),
    "Pune": (18.5204, 73.8567),
    "Bengaluru": (12.9716, 77.5946),
    "Delhi": (28.6139, 77.2090),
    "Hyderabad": (17.3850, 78.4867),
    "Chennai": (13.0827, 80.2707),
}


def haversine_km(lat1, lon1, lat2, lon2):
    r = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2) ** 2
    )
    return round(r * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "service": "get-well-soon-ml"})


@app.route("/predict-disease", methods=["POST"])
def predict_disease():
    body = request.get_json(silent=True) or {}
    symptoms = [s.strip().lower().replace(" ", "_") for s in body.get("symptoms", [])]
    free_text = str(body.get("freeText", "")).lower()

    row = {col: 0 for col in FEATURES}
    for col in FEATURES:
        readable = col.replace("_", " ")
        if col in symptoms or readable in free_text:
            row[col] = 1

    X_input = pd.DataFrame([row], columns=FEATURES)
    probs = MODEL.predict_proba(X_input)[0]
    classes = MODEL.classes_

    ranked = sorted(zip(classes, probs), key=lambda x: x[1], reverse=True)[:3]
    predictions = [
        {
            "disease": disease,
            "probability": round(float(prob), 3),
            "recommendedSpeciality": SPECIALITY_MAP.get(disease, "General Medicine"),
        }
        for disease, prob in ranked
    ]

    return jsonify(
        {
            "predictions": predictions,
            "recommendedSpeciality": predictions[0]["recommendedSpeciality"],
            "disclaimer": "Informational triage only; not a medical diagnosis.",
        }
    )


@app.route("/recommend-hospitals", methods=["POST"])
def recommend_hospitals():
    body = request.get_json(silent=True) or {}
    target_city = body.get("targetCity", "Mumbai")
    desired_spec = str(body.get("speciality", "")).lower()
    hospitals = body.get("hospitals", [])

    target_lat, target_lng = CITY_COORDS.get(target_city, CITY_COORDS["Mumbai"])
    ranked = []

    for h in hospitals:
        dist_km = haversine_km(target_lat, target_lng, float(h["latitude"]), float(h["longitude"]))
        exact_city = str(h.get("city", "")).lower() == target_city.lower()
        distance_score = (1 - min(dist_km, 25) / 50) if exact_city else math.exp(-dist_km / 350)
        rating_score = min(5.0, max(0.0, float(h.get("rating", 4.5)))) / 5.0
        depts = [d.lower() for d in h.get("departments", [])]
        spec_match = 1.0 if (not desired_spec or any(desired_spec in d for d in depts)) else 0.25
        avail_score = min(1.0, float(h.get("availableSlotsCount", 0)) / 12.0)

        score = round(0.32 * distance_score + 0.28 * spec_match + 0.24 * rating_score + 0.16 * avail_score, 4)
        ranked.append({**h, "distanceKm": dist_km, "matchScore": score})

    ranked.sort(key=lambda x: x["matchScore"], reverse=True)
    return jsonify({"targetCity": target_city, "recommendations": ranked[:5]})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5001)))
