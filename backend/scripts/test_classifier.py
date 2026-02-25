"""Quick assertions for incident classifier."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app.incidents import classify_incident

def test_water_stress():
    pt, sev, status = classify_incident("Crops are dry. No rain for weeks. Wilting leaves.")
    assert pt == "water_stress", f"Expected water_stress, got {pt}"
    assert sev in ("low", "medium", "high")
    assert status in ("open", "critical")

def test_nutrient():
    pt, _, _ = classify_incident("Leaves turning yellow. Pale color.")
    assert pt == "nutrient_deficiency", f"Expected nutrient_deficiency, got {pt}"

def test_pest():
    pt, _, _ = classify_incident("Bugs and worms eating leaves. Holes everywhere.")
    assert pt == "pest", f"Expected pest, got {pt}"

def test_disease():
    pt, _, _ = classify_incident("Spots and mold on plants. Rotting.")
    assert pt == "disease", f"Expected disease, got {pt}"

def test_other():
    pt, _, _ = classify_incident("Something odd in the field.")
    assert pt == "other", f"Expected other, got {pt}"

def test_high_severity():
    _, sev, status = classify_incident("Many plants dead. Whole field affected. Spreading fast.")
    assert sev == "high", f"Expected high severity, got {sev}"
    assert status == "critical", f"Expected critical status, got {status}"

def test_low_severity():
    _, sev, _ = classify_incident("Few yellow leaves in a small area.")
    assert sev == "low", f"Expected low severity, got {sev}"

if __name__ == "__main__":
    test_water_stress()
    test_nutrient()
    test_pest()
    test_disease()
    test_other()
    test_high_severity()
    test_low_severity()
    print("All classifier tests passed.")
