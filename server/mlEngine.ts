export interface SymptomPredictionRequest {
  symptoms: string[];
  freeText?: string;
  age?: number;
}

export interface DiseasePrediction {
  disease: string;
  probability: number;
  recommendedSpeciality: string;
  urgency: 'Routine' | 'Prompt' | 'Urgent';
  matchedSymptoms: string[];
  guidance: string;
}

export interface HospitalCandidate {
  id: number;
  name: string;
  city: string;
  address: string;
  phone: string;
  rating: number;
  latitude: number;
  longitude: number;
  image_url: string;
  departments: string[];
  availableSlotsCount: number;
  matchingDoctorsCount: number;
}

export interface RankedHospital extends HospitalCandidate {
  distanceKm: number;
  matchScore: number;
  scoreBreakdown: {
    specialityMatch: number;
    ratingScore: number;
    distanceScore: number;
    availabilityScore: number;
  };
}

export const CITY_COORDINATES: Record<string, { lat: number; lng: number }> = {
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Pune: { lat: 18.5204, lng: 73.8567 },
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Delhi: { lat: 28.6139, lng: 77.209 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
  Ahmedabad: { lat: 23.0225, lng: 72.5714 },
  Kolkata: { lat: 22.5726, lng: 88.3639 },
};

export const KNOWN_SYMPTOMS = [
  'fever',
  'cough',
  'shortness of breath',
  'chest pain',
  'palpitations',
  'headache',
  'migraine aura',
  'dizziness',
  'numbness',
  'skin rash',
  'itching',
  'hair fall',
  'acne',
  'joint pain',
  'back pain',
  'swelling',
  'stomach pain',
  'acidity',
  'nausea',
  'fatigue',
  'weight loss',
  'blurred vision',
  'sore throat',
  'high blood pressure',
  'excessive thirst',
  'anxiety',
  'insomnia',
];

interface DiseaseProfile {
  disease: string;
  speciality: string;
  urgency: 'Routine' | 'Prompt' | 'Urgent';
  weights: Record<string, number>;
  guidance: string;
}

const DISEASE_PROFILES: DiseaseProfile[] = [
  {
    disease: 'Hypertensive Heart Strain / Cardiac Evaluation',
    speciality: 'Cardiology',
    urgency: 'Urgent',
    weights: {
      'chest pain': 0.95,
      palpitations: 0.85,
      'shortness of breath': 0.8,
      'high blood pressure': 0.9,
      dizziness: 0.5,
      fatigue: 0.35,
    },
    guidance: 'Schedule an ECG and lipid profile checkup promptly with a cardiologist.',
  },
  {
    disease: 'Migraine / Tension Cephalalgia',
    speciality: 'Neurology',
    urgency: 'Prompt',
    weights: {
      headache: 0.9,
      'migraine aura': 0.95,
      dizziness: 0.65,
      nausea: 0.55,
      'blurred vision': 0.6,
      numbness: 0.5,
      insomnia: 0.35,
    },
    guidance: 'Track headache triggers and consult a neurologist for targeted evaluation.',
  },
  {
    disease: 'Atopic Dermatitis / Scalp Folliculitis',
    speciality: 'Skin and Hair Specialist',
    urgency: 'Routine',
    weights: {
      'skin rash': 0.95,
      itching: 0.9,
      'hair fall': 0.85,
      acne: 0.8,
    },
    guidance: 'Avoid harsh topical products and book a dermatology skin and scalp check.',
  },
  {
    disease: 'Upper Respiratory Tract Infection / Bronchitis',
    speciality: 'Pulmonology',
    urgency: 'Prompt',
    weights: {
      cough: 0.92,
      fever: 0.8,
      'sore throat': 0.85,
      'shortness of breath': 0.72,
      fatigue: 0.45,
    },
    guidance: 'Monitor temperature and oxygen saturation; consult a pulmonologist or physician.',
  },
  {
    disease: 'Viral Pyrexia / General Metabolic Screening',
    speciality: 'General Medicine',
    urgency: 'Prompt',
    weights: {
      fever: 0.9,
      fatigue: 0.75,
      headache: 0.45,
      'sore throat': 0.45,
      nausea: 0.4,
      'joint pain': 0.4,
    },
    guidance: 'Stay hydrated and complete a CBC blood panel during your general checkup.',
  },
  {
    disease: 'Osteoarthritis / Musculoskeletal Strain',
    speciality: 'Orthopedics',
    urgency: 'Routine',
    weights: {
      'joint pain': 0.95,
      'back pain': 0.92,
      swelling: 0.8,
      numbness: 0.4,
    },
    guidance: 'Rest the affected joint and consider an orthopedic assessment and X-ray.',
  },
  {
    disease: 'Gastritis / Acid Reflux (GERD)',
    speciality: 'General Medicine',
    urgency: 'Routine',
    weights: {
      'stomach pain': 0.92,
      acidity: 0.95,
      nausea: 0.78,
      'chest pain': 0.25,
    },
    guidance: 'Avoid spicy or late meals and consult a physician for gastro-protective care.',
  },
  {
    disease: 'Type 2 Diabetes / Endocrine Imbalance',
    speciality: 'Endocrinology',
    urgency: 'Prompt',
    weights: {
      'excessive thirst': 0.95,
      'weight loss': 0.82,
      fatigue: 0.75,
      'blurred vision': 0.65,
      'hair fall': 0.35,
    },
    guidance: 'Book fasting blood glucose and HbA1c screening with an endocrinologist.',
  },
  {
    disease: 'Chronic Stress / Lifestyle Imbalance (Ayurvedic Wellness)',
    speciality: 'Ayurveda (BAMS)',
    urgency: 'Routine',
    weights: {
      insomnia: 0.9,
      anxiety: 0.88,
      fatigue: 0.65,
      acidity: 0.45,
      'hair fall': 0.45,
    },
    guidance: 'Consider holistic lifestyle, sleep hygiene, and restorative BAMS consultation.',
  },
];

export function predictDiseaseFromSymptoms(req: SymptomPredictionRequest): {
  predictions: DiseasePrediction[];
  recommendedSpeciality: string;
  disclaimer: string;
} {
  const normalizedSet = new Set<string>(
    req.symptoms.map((s) => s.trim().toLowerCase()).filter(Boolean)
  );

  if (req.freeText) {
    const lower = req.freeText.toLowerCase();
    for (const sym of KNOWN_SYMPTOMS) {
      if (lower.includes(sym)) {
        normalizedSet.add(sym);
      }
    }
    if (lower.includes('breath')) normalizedSet.add('shortness of breath');
    if (lower.includes('heart') || lower.includes('bp')) normalizedSet.add('high blood pressure');
    if (lower.includes('rash') || lower.includes('allergy')) normalizedSet.add('skin rash');
    if (lower.includes('hair')) normalizedSet.add('hair fall');
    if (lower.includes('belly') || lower.includes('abdomen')) normalizedSet.add('stomach pain');
    if (lower.includes('sleep')) normalizedSet.add('insomnia');
    if (lower.includes('knee') || lower.includes('bone')) normalizedSet.add('joint pain');
  }

  const inputSymptoms = Array.from(normalizedSet);

  const scored = DISEASE_PROFILES.map((profile) => {
    let score = 0;
    const matched: string[] = [];
    const totalPossible = Object.values(profile.weights).reduce((a, b) => a + b, 0);

    for (const sym of inputSymptoms) {
      if (profile.weights[sym]) {
        score += profile.weights[sym];
        matched.push(sym);
      }
    }

    const rawRatio = totalPossible > 0 ? score / Math.min(totalPossible, 2.2) : 0;
    return {
      profile,
      matched,
      rawScore: score + (matched.length > 1 ? matched.length * 0.12 : 0),
      ratio: Math.min(0.96, rawRatio),
    };
  })
    .filter((item) => item.matched.length > 0)
    .sort((a, b) => b.rawScore - a.rawScore);

  if (scored.length === 0) {
    return {
      predictions: [
        {
          disease: 'General Preventive Health Assessment',
          probability: 0.68,
          recommendedSpeciality: 'General Medicine',
          urgency: 'Routine',
          matchedSymptoms: inputSymptoms.length ? inputSymptoms : ['general checkup'],
          guidance: 'Start with a General Physician checkup for baseline vitals and lab panels.',
        },
      ],
      recommendedSpeciality: 'General Medicine',
      disclaimer:
        'Medical Disclaimer: This symptom checker provides informational triage guidance only and is NOT a medical diagnosis. Always consult a qualified physician.',
    };
  }

  const sumScores = scored.slice(0, 3).reduce((acc, s) => acc + s.rawScore, 0) || 1;
  const predictions: DiseasePrediction[] = scored.slice(0, 3).map((s, idx) => ({
    disease: s.profile.disease,
    probability: Number(
      Math.min(0.95, Math.max(0.18, (s.rawScore / sumScores) * (idx === 0 ? 0.92 : 0.85))).toFixed(2)
    ),
    recommendedSpeciality: s.profile.speciality,
    urgency: s.profile.urgency,
    matchedSymptoms: s.matched,
    guidance: s.profile.guidance,
  }));

  return {
    predictions,
    recommendedSpeciality: predictions[0].recommendedSpeciality,
    disclaimer:
      'Medical Disclaimer: This symptom checker uses statistical pattern matching for triage guidance only and is NOT a medical diagnosis. Seek emergency care immediately for severe chest pain, breathing distress, or sudden neurological symptoms.',
  };
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}

export function rankHospitals(
  candidates: HospitalCandidate[],
  targetCity: string,
  desiredSpeciality?: string
): RankedHospital[] {
  const targetCoord = CITY_COORDINATES[targetCity] || CITY_COORDINATES.Mumbai;

  return candidates
    .map((h) => {
      const distanceKm = haversineKm(targetCoord.lat, targetCoord.lng, h.latitude, h.longitude);

      const cityExactBonus = h.city.toLowerCase() === targetCity.toLowerCase() ? 1 : 0;
      const distanceScore = Number(
        Math.max(0.05, cityExactBonus ? 1 - Math.min(distanceKm, 25) / 50 : Math.exp(-distanceKm / 350)).toFixed(3)
      );
      const ratingScore = Number((Math.min(5, Math.max(0, h.rating)) / 5).toFixed(3));
      const specialityMatch = desiredSpeciality
        ? h.departments.some((d) => d.toLowerCase().includes(desiredSpeciality.toLowerCase())) ||
          h.matchingDoctorsCount > 0
          ? 1
          : 0.25
        : 0.85;
      const availabilityScore = Number(Math.min(1, h.availableSlotsCount / 12).toFixed(3));

      const matchScore = Number(
        (
          0.32 * distanceScore +
          0.28 * specialityMatch +
          0.24 * ratingScore +
          0.16 * availabilityScore
        ).toFixed(3)
      );

      return {
        ...h,
        distanceKm,
        matchScore,
        scoreBreakdown: {
          specialityMatch: Math.round(specialityMatch * 100),
          ratingScore: Math.round(ratingScore * 100),
          distanceScore: Math.round(distanceScore * 100),
          availabilityScore: Math.round(availabilityScore * 100),
        },
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore);
}
