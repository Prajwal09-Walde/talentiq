import logging
from collections import Counter
from datetime import datetime, timedelta
from fastapi import APIRouter, Query, HTTPException, Depends
from app.db.database import db
from app.routers.auth import get_current_user

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/analytics", tags=["Analytics"])

@router.get("")
async def get_analytics(
    tenant_id: str = "companyA",
    range_days: str = Query("30", description="Choices: 7, 30, all"),
    current_user: dict = Depends(get_current_user)
):
    """
    Computes HR Telemetry Metrics:
    1. Key KPI Cards (Total Queries, Success Rate, Policy Gaps, Most Active Day)
    2. Top 10 common questions (for Bar Charts)
    3. Missing Policies list (questions answering 'I don't have information on that')
    4. Feedback scores distribution
    """
    # Fetch queries
    queries = db.get_analytics(tenant_id)
    
    if not queries:
        return {
            "success": True,
            "metrics": {
                "total_queries": 0,
                "success_rate": 0,
                "policy_gaps_rate": 0,
                "most_active_day": "None"
            },
            "top_questions": [],
            "policy_gaps": [],
            "feedback_distribution": {"positive": 0, "negative": 0}
        }

    # Filter queries by datetime range
    filtered_queries = []
    now = datetime.utcnow()
    
    if range_days == "7":
        cutoff = now - timedelta(days=7)
    elif range_days == "30":
        cutoff = now - timedelta(days=30)
    else:
        cutoff = None
        
    for q in queries:
        try:
            q_time = datetime.fromisoformat(q["timestamp"])
            if cutoff is None or q_time >= cutoff:
                filtered_queries.append(q)
        except Exception:
            # Fallback if timestamp format is slightly irregular
            filtered_queries.append(q)

    # 1. Compute KPIs
    total_q = len(filtered_queries)
    if total_q == 0:
        return {
            "success": True,
            "metrics": {
                "total_queries": 0,
                "success_rate": 0,
                "policy_gaps_rate": 0,
                "most_active_day": "None"
            },
            "top_questions": [],
            "policy_gaps": [],
            "feedback_distribution": {"positive": 0, "negative": 0}
        }
        
    answered_q = sum(1 for q in filtered_queries if q["was_answered"] == 1)
    unanswered_q = total_q - answered_q
    
    success_rate = round((answered_q / total_q) * 100)
    gap_rate = round((unanswered_q / total_q) * 100)
    
    # Calculate most active day
    days_of_week = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
    day_counts = Counter()
    for q in filtered_queries:
        try:
            q_time = datetime.fromisoformat(q["timestamp"])
            day_counts[days_of_week[q_time.weekday()]] += 1
        except Exception:
            pass
            
    most_active_day = day_counts.most_common(1)[0][0] if day_counts else "None"
    
    # 2. Top Questions (grouping similar questions by simple keyword matching or just listing unique questions)
    # Since it's a demo telemetry, we'll list the questions and aggregate occurrences of matching words
    question_texts = [q["question"].strip() for q in filtered_queries]
    question_counts = Counter(question_texts)
    
    top_questions = [
        {"question": q, "count": count}
        for q, count in question_counts.most_common(10)
    ]
    
    # 3. Policy Gaps (List of unanswered questions with feedback if any)
    policy_gaps = []
    for q in filtered_queries:
        if q["was_answered"] == 0:
            policy_gaps.append({
                "id": q["id"],
                "question": q["question"],
                "category": q.get("feedback_category") or "not_covered",
                "feedback": q.get("feedback_text"),
                "timestamp": q["timestamp"]
            })
            
    # 4. Feedback Scores
    pos_feedback = sum(1 for q in filtered_queries if q.get("rating") == 1)
    neg_feedback = sum(1 for q in filtered_queries if q.get("rating") == -1)
    
    return {
        "success": True,
        "metrics": {
            "total_queries": total_q,
            "success_rate": success_rate,
            "policy_gaps_rate": gap_rate,
            "most_active_day": most_active_day
        },
        "top_questions": top_questions,
        "policy_gaps": policy_gaps[:15], # Limit list to top 15 gaps for layout density
        "feedback_distribution": {
            "positive": pos_feedback,
            "negative": neg_feedback
        }
    }

@router.get("/demographics")
async def get_demographics(
    tenant_id: str = "companyA",
    current_user: dict = Depends(get_current_user)
):
    """
    Computes Employee Demographics, Satisfaction, and Attrition Analytics:
    1. Overall Metrics (Total headcount, average age, average tenure, attrition rate)
    2. Department distribution (headcount & attrition rate per department)
    3. Average satisfaction indices (Job, Environment, Relationship, WorkLifeBalance)
    4. Compensation Trends (Average income per department & Salary Slab distribution)
    5. Attrition Risk correlates (Overtime impact on attrition)
    """
    employees = db.get_all_employees()
    if not employees:
        return {
            "success": True,
            "metrics": {
                "total_employees": 0,
                "attrition_rate": 0,
                "average_age": 0,
                "average_tenure": 0
            },
            "department_distribution": [],
            "satisfaction_indices": {
                "job_satisfaction": 0,
                "environment_satisfaction": 0,
                "relationship_satisfaction": 0,
                "work_life_balance": 0
            },
            "compensation_trends": [],
            "attrition_by_overtime": []
        }

    total_emp = len(employees)
    attrition_yes = sum(1 for e in employees if e.get("attrition") == "Yes")
    attrition_rate = round((attrition_yes / total_emp) * 100, 1) if total_emp > 0 else 0
    avg_age = round(sum(e.get("age") or 0 for e in employees) / total_emp, 1) if total_emp > 0 else 0
    avg_tenure = round(sum(e.get("years_at_company") or 0 for e in employees) / total_emp, 1) if total_emp > 0 else 0

    # 1. Department Distribution
    depts = set(e.get("department") for e in employees if e.get("department"))
    dept_dist = []
    for dept in depts:
        dept_emps = [e for e in employees if e.get("department") == dept]
        d_total = len(dept_emps)
        d_attr = sum(1 for e in dept_emps if e.get("attrition") == "Yes")
        dept_dist.append({
            "department": dept,
            "count": d_total,
            "attrition": d_attr,
            "attrition_rate": round((d_attr / d_total) * 100, 1) if d_total > 0 else 0
        })

    # 2. Overall Satisfaction Indices
    sum_job_sat = sum(e.get("job_satisfaction") or 0 for e in employees)
    sum_env_sat = sum(e.get("environment_satisfaction") or 0 for e in employees)
    sum_rel_sat = sum(e.get("relationship_satisfaction") or 0 for e in employees)
    sum_wlb = sum(e.get("work_life_balance") or 0 for e in employees)

    satisfaction_indices = {
        "job_satisfaction": round(sum_job_sat / total_emp, 2) if total_emp > 0 else 0,
        "environment_satisfaction": round(sum_env_sat / total_emp, 2) if total_emp > 0 else 0,
        "relationship_satisfaction": round(sum_rel_sat / total_emp, 2) if total_emp > 0 else 0,
        "work_life_balance": round(sum_wlb / total_emp, 2) if total_emp > 0 else 0
    }

    # 3. Compensation & Salary Slab
    comp_trends = []
    for dept in depts:
        dept_emps = [e for e in employees if e.get("department") == dept]
        d_total = len(dept_emps)
        avg_income = round(sum(e.get("monthly_income") or 0 for e in dept_emps) / d_total) if d_total > 0 else 0
        
        # Salary slabs distribution in this department
        slabs = {"Upto 5k": 0, "5k-10k": 0, "10k-15k": 0, "15k+": 0}
        for e in dept_emps:
            slab = e.get("salary_slab")
            if slab in slabs:
                slabs[slab] += 1
            else:
                inc = e.get("monthly_income") or 0
                if inc <= 5000:
                    slabs["Upto 5k"] += 1
                elif inc <= 10000:
                    slabs["5k-10k"] += 1
                elif inc <= 15000:
                    slabs["10k-15k"] += 1
                else:
                    slabs["15k+"] += 1
                    
        comp_trends.append({
            "department": dept,
            "avg_income": avg_income,
            "slabs": slabs
        })

    # 4. Attrition by Overtime
    ot_yes_emps = [e for e in employees if e.get("over_time") == "Yes"]
    ot_no_emps = [e for e in employees if e.get("over_time") == "No"]
    
    ot_yes_total = len(ot_yes_emps)
    ot_yes_attr = sum(1 for e in ot_yes_emps if e.get("attrition") == "Yes")
    
    ot_no_total = len(ot_no_emps)
    ot_no_attr = sum(1 for e in ot_no_emps if e.get("attrition") == "Yes")
    
    attrition_by_overtime = [
        {
            "category": "Overtime Required",
            "total": ot_yes_total,
            "attrition": ot_yes_attr,
            "rate": round((ot_yes_attr / ot_yes_total) * 100, 1) if ot_yes_total > 0 else 0
        },
        {
            "category": "No Overtime",
            "total": ot_no_total,
            "attrition": ot_no_attr,
            "rate": round((ot_no_attr / ot_no_total) * 100, 1) if ot_no_total > 0 else 0
        }
    ]

    return {
        "success": True,
        "metrics": {
            "total_employees": total_emp,
            "attrition_rate": attrition_rate,
            "average_age": avg_age,
            "average_tenure": avg_tenure
        },
        "department_distribution": dept_dist,
        "satisfaction_indices": satisfaction_indices,
        "compensation_trends": comp_trends,
        "attrition_by_overtime": attrition_by_overtime
    }

