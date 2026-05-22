import logging
import json
from app.db.database import db

logging.basicConfig(level=logging.INFO)

def test_demographics():
    print("=" * 60)
    print("     Talentiq Employee Analytics Seeding Verification")
    print("=" * 60)
    
    # 1. Fetch all employees
    employees = db.get_all_employees()
    print(f"[TEST 1] Loaded employee records from database.")
    print(f"  - Total Count: {len(employees)}")
    assert len(employees) > 0, "No employees found in DB!"
    
    # 2. Extract some metrics
    total_emp = len(employees)
    attrition_yes = sum(1 for e in employees if e.get("attrition") == "Yes")
    attrition_rate = round((attrition_yes / total_emp) * 100, 1) if total_emp > 0 else 0
    avg_age = round(sum(e.get("age") or 0 for e in employees) / total_emp, 1) if total_emp > 0 else 0
    avg_tenure = round(sum(e.get("years_at_company") or 0 for e in employees) / total_emp, 1) if total_emp > 0 else 0
    
    print("\n[TEST 2] Key Demographic Averages:")
    print(f"  - Attrition Rate: {attrition_rate}%")
    print(f"  - Average Age: {avg_age} years")
    print(f"  - Average Tenure: {avg_tenure} years")
    
    # 3. Department distribution
    depts = set(e.get("department") for e in employees if e.get("department"))
    print("\n[TEST 3] Department Distributions:")
    for dept in depts:
        dept_emps = [e for e in employees if e.get("department") == dept]
        d_total = len(dept_emps)
        d_attr = sum(1 for e in dept_emps if e.get("attrition") == "Yes")
        d_attr_rate = round((d_attr / d_total) * 100, 1) if d_total > 0 else 0
        print(f"  - {dept}: {d_total} employees | Attrition: {d_attr} ({d_attr_rate}%)")
        
    print("=" * 60)
    print("          All Local Seeding Tests Passed!")
    print("=" * 60)

if __name__ == "__main__":
    test_demographics()
