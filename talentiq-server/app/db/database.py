import sqlite3
import os
import json
import logging
from datetime import datetime
from app.core.config import settings

logger = logging.getLogger(__name__)

# Constants
SQLITE_DB_PATH = "talentiq.db"

class DatabaseAdapter:
    def __init__(self):
        self.mock_mode = settings.is_mock_mode
        self.supabase_client = None
        
        if self.mock_mode:
            logger.info("Initializing in LOCAL SQLite Sandbox Database mode.")
            self._init_sqlite()
        else:
            logger.info("Initializing in SUPABASE production database mode.")
            try:
                from supabase import create_client
                self.supabase_client = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)
            except Exception as e:
                logger.error(f"Failed to connect to Supabase: {e}. Falling back to SQLite.")
                self.mock_mode = True
                self._init_sqlite()

    def _init_sqlite(self):
        """Initializes SQLite schema for sandbox mode."""
        conn = sqlite3.connect(SQLITE_DB_PATH)
        cursor = conn.cursor()
        
        # Table: documents
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS documents (
                id TEXT PRIMARY KEY,
                tenant_id TEXT NOT NULL,
                filename TEXT NOT NULL,
                size INTEGER NOT NULL,
                status TEXT NOT NULL,
                uploaded_at TEXT NOT NULL
            )
        """)
        
        # Table: queries (analytics and feedback)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS queries (
                id TEXT PRIMARY KEY,
                tenant_id TEXT NOT NULL,
                user_id TEXT NOT NULL,
                question TEXT NOT NULL,
                answer TEXT NOT NULL,
                was_answered INTEGER NOT NULL, -- 1 for True, 0 for False
                rating INTEGER, -- 1 for thumbs up, -1 for thumbs down, NULL for no rating
                feedback_category TEXT, -- 'wrong_answer', 'incomplete', 'not_relevant', etc.
                feedback_text TEXT,
                timestamp TEXT NOT NULL
            )
        """)
        
        # Table: employees (organizational metrics seeded from HR_Analytics.csv)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS employees (
                emp_id TEXT PRIMARY KEY,
                age INTEGER,
                age_group TEXT,
                attrition TEXT,
                business_travel TEXT,
                department TEXT,
                distance_from_home INTEGER,
                education INTEGER,
                education_field TEXT,
                environment_satisfaction INTEGER,
                gender TEXT,
                job_involvement INTEGER,
                job_level INTEGER,
                job_role TEXT,
                job_satisfaction INTEGER,
                marital_status TEXT,
                monthly_income INTEGER,
                salary_slab TEXT,
                over_time TEXT,
                percent_salary_hike INTEGER,
                performance_rating INTEGER,
                relationship_satisfaction INTEGER,
                total_working_years INTEGER,
                work_life_balance INTEGER,
                years_at_company INTEGER,
                years_since_last_promotion INTEGER
            )
        """)
        
        # Table: users
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS users (
                email TEXT PRIMARY KEY,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL,
                name TEXT,
                created_at TEXT NOT NULL
            )
        """)
        
        # Seed default users
        cursor.execute("SELECT COUNT(*) FROM users")
        if cursor.fetchone()[0] == 0:
            from app.core.security import hash_password
            now_iso = datetime.utcnow().isoformat()
            default_users = [
                ("admin@company.com", hash_password("password123"), "hr_admin", "Alex Vance", now_iso),
                ("employee@company.com", hash_password("password123"), "employee", "Sarah Connor", now_iso)
            ]
            cursor.executemany("INSERT INTO users VALUES (?, ?, ?, ?, ?)", default_users)
        
        # Insert a few sample queries for mock telemetry on cold start
        cursor.execute("SELECT COUNT(*) FROM queries")
        if cursor.fetchone()[0] == 0:
            sample_queries = [
                ("q1", "companyA", "user1", "What is the maternity leave policy?", "You get 12 weeks of paid maternity leave.", 1, 1, None, None, "2026-05-18T10:00:00"),
                ("q2", "companyA", "user2", "How many sick days do I get?", "You get 10 paid sick days per calendar year.", 1, 1, None, None, "2026-05-18T14:30:00"),
                ("q3", "companyA", "user3", "Can I pet dogs in the office?", "I don't have information on that in the current policies.", 0, -1, "not_relevant", "We should add office rules.", "2026-05-19T09:15:00"),
                ("q4", "companyA", "user4", "What is the health insurance coverage?", "Our plan covers 80% of dental and medical care.", 1, None, None, None, "2026-05-19T11:45:00"),
                ("q5", "companyA", "user1", "How do I claim travel expense?", "I don't have information on that in the current policies.", 0, -1, "incomplete", "No travel claim docs uploaded.", "2026-05-20T08:00:00"),
            ]
            cursor.executemany("INSERT OR IGNORE INTO queries VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", sample_queries)
            
        # Actively purge hardcoded seed entries from local SQLite if they exist
        cursor.execute("DELETE FROM documents WHERE id IN ('d1', 'd2')")
            
        conn.commit()
        conn.close()

    # --- User Accounts APIs ---
    def create_user(self, email: str, password_hash: str, role: str, name: str = None):
        email_clean = email.strip().lower()
        created_at = datetime.utcnow().isoformat()
        if self.mock_mode:
            conn = sqlite3.connect(SQLITE_DB_PATH)
            cursor = conn.cursor()
            cursor.execute(
                "INSERT INTO users (email, password_hash, role, name, created_at) VALUES (?, ?, ?, ?, ?)",
                (email_clean, password_hash, role, name, created_at)
            )
            conn.commit()
            conn.close()
            return {"email": email_clean, "role": role, "name": name}
        else:
            response = self.supabase_client.table("users").insert({
                "email": email_clean,
                "password_hash": password_hash,
                "role": role,
                "name": name,
                "created_at": created_at
            }).execute()
            return response.data[0] if response.data else None

    def get_user_by_email(self, email: str):
        email_clean = email.strip().lower()
        if self.mock_mode:
            conn = sqlite3.connect(SQLITE_DB_PATH)
            conn.row_factory = sqlite3.Row
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM users WHERE email = ?", (email_clean,))
            row = cursor.fetchone()
            conn.close()
            return dict(row) if row else None
        else:
            try:
                response = self.supabase_client.table("users").select("*").eq("email", email_clean).execute()
                return response.data[0] if response.data else None
            except Exception:
                return None

    def update_user_password(self, email: str, password_hash: str) -> bool:
        email_clean = email.strip().lower()
        if self.mock_mode:
            conn = sqlite3.connect(SQLITE_DB_PATH)
            cursor = conn.cursor()
            cursor.execute(
                "UPDATE users SET password_hash = ? WHERE email = ?",
                (password_hash, email_clean)
            )
            updated = cursor.rowcount > 0
            conn.commit()
            conn.close()
            return updated
        else:
            try:
                response = self.supabase_client.table("users").update({
                    "password_hash": password_hash
                }).eq("email", email_clean).execute()
                return len(response.data) > 0 if response.data else False
            except Exception:
                return False



    # --- Document APIs ---
    def save_document(self, doc_id: str, tenant_id: str, filename: str, size: int, status: str = "indexing"):
        uploaded_at = datetime.utcnow().isoformat()
        if self.mock_mode:
            conn = sqlite3.connect(SQLITE_DB_PATH)
            cursor = conn.cursor()
            cursor.execute(
                "INSERT OR REPLACE INTO documents (id, tenant_id, filename, size, status, uploaded_at) VALUES (?, ?, ?, ?, ?, ?)",
                (doc_id, tenant_id, filename, size, status, uploaded_at)
            )
            conn.commit()
            conn.close()
        else:
            self.supabase_client.table("documents").upsert({
                "id": doc_id,
                "tenant_id": tenant_id,
                "filename": filename,
                "size": size,
                "status": status,
                "uploaded_at": uploaded_at
            }).execute()

    def update_document_status(self, doc_id: str, status: str):
        if self.mock_mode:
            conn = sqlite3.connect(SQLITE_DB_PATH)
            cursor = conn.cursor()
            cursor.execute("UPDATE documents SET status = ? WHERE id = ?", (status, doc_id))
            conn.commit()
            conn.close()
        else:
            self.supabase_client.table("documents").update({"status": status}).eq("id", doc_id).execute()

    def get_documents(self, tenant_id: str):
        if self.mock_mode:
            conn = sqlite3.connect(SQLITE_DB_PATH)
            conn.row_factory = sqlite3.Row
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM documents WHERE tenant_id = ? ORDER BY uploaded_at DESC", (tenant_id,))
            rows = [dict(row) for row in cursor.fetchall()]
            conn.close()
            return rows
        else:
            response = self.supabase_client.table("documents").select("*").eq("tenant_id", tenant_id).order("uploaded_at", desc=True).execute()
            return response.data

    def get_document_by_id(self, doc_id: str):
        if self.mock_mode:
            conn = sqlite3.connect(SQLITE_DB_PATH)
            conn.row_factory = sqlite3.Row
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM documents WHERE id = ?", (doc_id,))
            row = cursor.fetchone()
            conn.close()
            return dict(row) if row else None
        else:
            try:
                response = self.supabase_client.table("documents").select("*").eq("id", doc_id).execute()
                return response.data[0] if response.data else None
            except Exception:
                return None

    def delete_document(self, doc_id: str):
        if self.mock_mode:
            conn = sqlite3.connect(SQLITE_DB_PATH)
            cursor = conn.cursor()
            cursor.execute("DELETE FROM documents WHERE id = ?", (doc_id,))
            conn.commit()
            conn.close()
        else:
            try:
                self.supabase_client.table("documents").delete().eq("id", doc_id).execute()
            except Exception:
                pass

    # --- Query & Telemetry APIs ---
    def save_query(self, query_id: str, tenant_id: str, user_id: str, question: str, answer: str, was_answered: bool):
        timestamp = datetime.utcnow().isoformat()
        was_ans_val = 1 if was_answered else 0
        if self.mock_mode:
            conn = sqlite3.connect(SQLITE_DB_PATH)
            cursor = conn.cursor()
            cursor.execute(
                "INSERT INTO queries (id, tenant_id, user_id, question, answer, was_answered, rating, feedback_category, feedback_text, timestamp) VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, NULL, ?)",
                (query_id, tenant_id, user_id, question, answer, was_ans_val, timestamp)
            )
            conn.commit()
            conn.close()
        else:
            self.supabase_client.table("queries").insert({
                "id": query_id,
                "tenant_id": tenant_id,
                "user_id": user_id,
                "question": question,
                "answer": answer,
                "was_answered": was_answered,
                "timestamp": timestamp
            }).execute()

    def update_feedback(self, query_id: str, rating: int, category: str = None, text: str = None):
        """rating = 1 for upvote, -1 for downvote"""
        if self.mock_mode:
            conn = sqlite3.connect(SQLITE_DB_PATH)
            cursor = conn.cursor()
            cursor.execute(
                "UPDATE queries SET rating = ?, feedback_category = ?, feedback_text = ? WHERE id = ?",
                (rating, category, text, query_id)
            )
            conn.commit()
            conn.close()
        else:
            self.supabase_client.table("queries").update({
                "rating": rating,
                "feedback_category": category,
                "feedback_text": text
            }).eq("id", query_id).execute()

    def get_analytics(self, tenant_id: str, days: int = 30):
        if self.mock_mode:
            conn = sqlite3.connect(SQLITE_DB_PATH)
            conn.row_factory = sqlite3.Row
            cursor = conn.cursor()
            
            # Filter condition
            # Since mock data has fixed timestamps, we can query them normally
            cursor.execute(
                "SELECT * FROM queries WHERE tenant_id = ? ORDER BY timestamp DESC", 
                (tenant_id,)
            )
            rows = [dict(row) for row in cursor.fetchall()]
            conn.close()
            return rows
        else:
            # Simple Supabase query
            response = self.supabase_client.table("queries").select("*").eq("tenant_id", tenant_id).execute()
            return response.data

    # --- Employee Demographics APIs ---
    def get_all_employees(self):
        if self.mock_mode:
            conn = sqlite3.connect(SQLITE_DB_PATH)
            conn.row_factory = sqlite3.Row
            cursor = conn.cursor()
            cursor.execute("SELECT * FROM employees")
            rows = [dict(row) for row in cursor.fetchall()]
            conn.close()
            return rows
        else:
            try:
                response = self.supabase_client.table("employees").select("*").execute()
                return response.data
            except Exception:
                return []

db = DatabaseAdapter()
