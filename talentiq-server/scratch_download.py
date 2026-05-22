import urllib.request
import json
import os
import sys

file_id = "17I_OcgqQKdyZmViYDaDFtN_QlFCfREDf"
download_url = f"https://docs.google.com/uc?export=download&id={file_id}&confirm=t"

output_file = "downloaded_dataset.csv"

print(f"Attempting to download file from: {download_url}")
try:
    # Use custom User-Agent to avoid getting blocked by Google
    req = urllib.request.Request(
        download_url, 
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
    )
    with urllib.request.urlopen(req) as response:
        content = response.read()
        
    # Check if we got a Google confirmation page or HTML instead of CSV
    if b"Google Drive - Virus scan warning" in content or b"confirm=" in content:
        print("Warning: Received a virus scan warning or confirmation page. Attempting to extract confirmation token...")
        # Try parsing the confirmation token from the HTML
        html_str = content.decode('utf-8', errors='ignore')
        import re
        confirm_token = re.search(r'confirm=([a-zA-Z0-9_]+)', html_str)
        if confirm_token:
            token = confirm_token.group(1)
            print(f"Found confirmation token: {token}")
            download_url = f"https://docs.google.com/uc?export=download&id={file_id}&confirm={token}"
            req = urllib.request.Request(download_url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req) as response:
                content = response.read()
        else:
            print("Could not find confirmation token. Saving raw content anyway to check.")
            
    with open(output_file, 'wb') as f:
        f.write(content)
        
    print(f"File downloaded successfully: {output_file} ({len(content)} bytes)")
    
    # Try reading the first few lines of the file to see the schema and type
    if len(content) > 0:
        print("\n--- FIRST 5 LINES ---")
        try:
            with open(output_file, 'r', encoding='utf-8') as f:
                for i in range(10):
                    line = f.readline()
                    if not line:
                        break
                    print(line.strip())
        except Exception as e:
            print(f"Could not print lines as UTF-8: {e}")
            print("Printing binary bytes head instead:")
            print(content[:500])

except Exception as e:
    print(f"Error occurred: {e}", file=sys.stderr)
