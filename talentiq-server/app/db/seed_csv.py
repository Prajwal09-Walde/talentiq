import os
import csv
import sqlite3
import random
import logging

logger = logging.getLogger(__name__)

CSV_PATH = r"C:\Users\HP\Downloads\HR_Analytics.csv"
SQLITE_DB_PATH = "talentiq.db"

def seed_employees_from_csv():
    """Reads HR_Analytics.csv and populates the SQLite employees table."""
    # Ensure database schema is initialized by importing the db instance
    from app.db.database import db

    conn = sqlite3.connect(SQLITE_DB_PATH)
    cursor = conn.cursor()
    
    # Check if table already contains data
    try:
        cursor.execute("SELECT COUNT(*) FROM employees")
        count = cursor.fetchone()[0]
        if count > 0:
            logger.info(f"Database already contains {count} employees. Seeding is already complete.")
            conn.close()
            return
    except sqlite3.OperationalError as e:
        logger.error(f"Employees table does not exist or has operational error: {e}")
        conn.close()
        return

    # Seeding
    records = []
    
    if os.path.exists(CSV_PATH):
        logger.info(f"Found local CSV at {CSV_PATH}. Starting automated parser...")
        try:
            with open(CSV_PATH, mode='r', encoding='utf-8-sig') as f:
                reader = csv.DictReader(f)
                for row in reader:
                    # Map the CSV fields to database columns
                    try:
                        records.append((
                            row.get("EmpID"),
                            int(row.get("Age")) if row.get("Age") else None,
                            row.get("AgeGroup"),
                            row.get("Attrition"),
                            row.get("BusinessTravel"),
                            row.get("Department"),
                            int(row.get("DistanceFromHome")) if row.get("DistanceFromHome") else None,
                            int(row.get("Education")) if row.get("Education") else None,
                            row.get("EducationField"),
                            int(row.get("EnvironmentSatisfaction")) if row.get("EnvironmentSatisfaction") else None,
                            row.get("Gender"),
                            int(row.get("JobInvolvement")) if row.get("JobInvolvement") else None,
                            int(row.get("JobLevel")) if row.get("JobLevel") else None,
                            row.get("JobRole"),
                            int(row.get("JobSatisfaction")) if row.get("JobSatisfaction") else None,
                            row.get("MaritalStatus"),
                            int(row.get("MonthlyIncome")) if row.get("MonthlyIncome") else None,
                            row.get("SalarySlab"),
                            row.get("OverTime"),
                            int(row.get("PercentSalaryHike")) if row.get("PercentSalaryHike") else None,
                            int(row.get("PerformanceRating")) if row.get("PerformanceRating") else None,
                            int(row.get("RelationshipSatisfaction")) if row.get("RelationshipSatisfaction") else None,
                            int(row.get("TotalWorkingYears")) if row.get("TotalWorkingYears") else None,
                            int(row.get("WorkLifeBalance")) if row.get("WorkLifeBalance") else None,
                            int(row.get("YearsAtCompany")) if row.get("YearsAtCompany") else None,
                            int(row.get("YearsSinceLastPromotion")) if row.get("YearsSinceLastPromotion") else None
                        ))
                    except Exception as parse_err:
                        # Skip row on parsing errors
                        logger.warning(f"Error parsing row: {parse_err}")
                        continue
        except Exception as e:
            logger.error(f"Failed to read CSV file: {e}")
    else:
        logger.warning(f"CSV file not found at {CSV_PATH}. Automated simulated cohort fallback triggered.")
        # Generate simulated records for local sandbox
        departments = ["Sales", "Research & Development", "Human Resources"]
        job_roles = {
            "Sales": ["Sales Executive", "Sales Representative", "Manager"],
            "Research & Development": ["Research Scientist", "Laboratory Technician", "Manufacturing Director", "Manager"],
            "Human Resources": ["Human Resources", "Manager"]
        }
        edu_fields = ["Life Sciences", "Medical", "Marketing", "Technical Degree", "Human Resources", "Other"]
        
        for i in range(1, 151):
            emp_id = f"MOCK{1000 + i}"
            age = random.randint(20, 60)
            if age <= 25:
                age_group = "18-25"
            elif age <= 35:
                age_group = "26-35"
            elif age <= 45:
                age_group = "36-45"
            elif age <= 55:
                age_group = "46-55"
            else:
                age_group = "55+"
                
            dept = random.choice(departments)
            role = random.choice(job_roles[dept])
            gender = random.choice(["Male", "Female"])
            marital = random.choice(["Single", "Married", "Divorced"])
            income = random.randint(1500, 19000)
            
            if income <= 5000:
                slab = "Upto 5k"
            elif income <= 10000:
                slab = "5k-10k"
            elif income <= 15000:
                slab = "10k-15k"
            else:
                slab = "15k+"
                
            attrition = "Yes" if random.random() < 0.16 else "No"
            overtime = "Yes" if random.random() < 0.28 else "No"
            
            records.append((
                emp_id, age, age_group, attrition, random.choice(["Non-Travel", "Travel_Rarely", "Travel_Frequently"]),
                dept, random.randint(1, 29), random.randint(1, 5), random.choice(edu_fields),
                random.randint(1, 4), gender, random.randint(1, 4), random.randint(1, 5), role,
                random.randint(1, 4), marital, income, slab, overtime, random.randint(11, 25),
                random.choice([3, 4]), random.randint(1, 4), random.randint(0, 40), random.randint(1, 4),
                random.randint(0, 20), random.randint(0, 15)
            ))
            
    if records:
        try:
            cursor.executemany("""
                INSERT OR REPLACE INTO employees (
                    emp_id, age, age_group, attrition, business_travel, department, distance_from_home,
                    education, education_field, environment_satisfaction, gender, job_involvement,
                    job_level, job_role, job_satisfaction, marital_status, monthly_income, salary_slab,
                    over_time, percent_salary_hike, performance_rating, relationship_satisfaction,
                    total_working_years, work_life_balance, years_at_company, years_since_last_promotion
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, records)
            conn.commit()
            logger.info(f"Successfully seeded {len(records)} employees into the database.")
        except Exception as e:
            logger.error(f"Error seeding database: {e}")
            
    conn.close()

if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    seed_employees_from_csv()
