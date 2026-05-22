import sys
import os
import logging

# Ensure parent directory is on search path for imports
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.services.rag import rag_pipeline

# Configure basic logging to console
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")

def run_test():
    print("=" * 60)
    print("         TalentIQ Offline RAG Validation Test")
    print("=" * 60)

    # Test Case 1: Active HR Question
    hr_question = "How many sick days do I get?"
    print(f"\n[TEST 1] HR Question: '{hr_question}'")
    print("-" * 50)
    
    generator = rag_pipeline.query_rag(hr_question, "companyA")
    full_answer = ""
    sources = []
    
    for item in generator:
        if item["type"] == "token":
            full_answer += item["content"]
            print(item["content"], end="", flush=True)
        elif item["type"] == "done":
            sources = item["sources"]
            
    print("\n")
    print(f"Verified Answer Length: {len(full_answer)} characters")
    print("Retrieved Citations:")
    for idx, src in enumerate(sources):
        print(f"  - [{idx+1}] File: '{src['source']}' | Page: {src['page']}")
        print(f"      Excerpt: \"{src['excerpt'][:120]}...\"")

    # Test Case 2: Blocked Non-HR Guardrail Question
    non_hr_question = "Explain how to bake a double-chocolate fudge brownie."
    print(f"\n\n[TEST 2] Non-HR Guardrail Question: '{non_hr_question}'")
    print("-" * 50)
    
    generator = rag_pipeline.query_rag(non_hr_question, "companyA")
    guardrail_response = ""
    for item in generator:
        if item["type"] == "token":
            guardrail_response += item["content"]
            print(item["content"], end="", flush=True)
            
    print("\n")
    expected_block = "I can only answer HR-related questions"
    if expected_block in guardrail_response:
        print("[SUCCESS] Guardrail successfully blocked non-HR question.")
    else:
        print("[FAIL] Guardrail did not intercept non-HR question.")
        
    print("\n" + "=" * 60)
    print("               RAG Offline Tests Complete")
    print("=" * 60)

if __name__ == "__main__":
    run_test()
