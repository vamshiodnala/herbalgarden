import pandas as pd
import json
import urllib.request
import urllib.parse
import os
import random
import math

url = 'https://raw.githubusercontent.com/indicwiki-iiit/indianmedicinalplant/main/Datasets/wikiplant_final.xlsx'
excel_path = 'wikiplant_final.xlsx'
output_json = 'plants.json'

if not os.path.exists(excel_path):
    print("Downloading dataset...")
    urllib.request.urlretrieve(url, excel_path)

print("Loading Excel file...")
df = pd.read_excel(excel_path)

plants = []

# Define categories and their keywords
categories_map = {
    "Immunity": ["fever", "immun", "infection", "cold", "cough", "malaria", "virus", "asthma", "respiratory"],
    "Skin Care": ["skin", "acne", "wound", "burn", "eczema", "psoriasis", "rash", "hair", "dandruff"],
    "Stress Relief": ["stress", "anxiety", "sleep", "calm", "relax", "depression", "adaptogen"],
    "Brain Health": ["brain", "memory", "cognitive", "intellect", "adhd", "nerve"],
    "Digestive": ["digesti", "stomach", "ulcer", "bowel", "diarrhea", "constipation", "liver", "gut", "nausea"],
    "Anti-Inflammatory": ["inflam", "joint", "arthritis", "pain", "swell", "antioxidant"]
}

colors = ["#2d6a4f", "#1b4332", "#52b788", "#d4a017", "#e9c46a", "#40916c", "#74c69d", "#95d5b2", "#1d3557", "#b7e4c7"]

def get_category_and_tags(text_content):
    if not isinstance(text_content, str):
        return "General", ["Medicinal"]
    text_lower = text_content.lower()
    matched_cats = []
    for cat, keywords in categories_map.items():
        if any(kw in text_lower for kw in keywords):
            matched_cats.append(cat)
    
    cat = matched_cats[0] if matched_cats else "General"
    tags = matched_cats[:3] if matched_cats else ["Medicinal"]
    return cat, tags

for idx, row in df.iterrows():
    # 1. Skip rows with no valid common name
    common_name = row.get('Names_Common_name')
    if pd.isna(common_name):
        common_name = row.get('plant_title')
    
    if pd.isna(common_name) or str(common_name).strip().lower() in ["", "nan", "none"]:
        continue
        
    botanical_name = row.get('Name')
    if pd.isna(botanical_name):
        botanical_name = "Unknown"
        
    # Get Genus for image filtering
    genus = ""
    bot_str = str(botanical_name).strip()
    if bot_str.lower() != "unknown":
        parts = bot_str.split()
        if len(parts) > 0:
            genus = parts[0].lower()
            
    summary = row.get('Summary')
    if pd.isna(summary):
        summary = row.get('Brief')
    if pd.isna(summary):
        summary = row.get('intro')
    if pd.isna(summary):
        summary = "No description available."
        
    uses = row.get('Uses')
    if pd.isna(uses) or not str(uses).strip():
        # Fallback: Extract medicinal sentences from summary
        summary_text = str(summary)
        sentences = summary_text.split('. ')
        med_sentences = [s for s in sentences if any(k in s.lower() for k in ['medicinal', 'use', 'treat', 'heal', 'cure', 'disease'])]
        if med_sentences:
            uses = ". ".join(med_sentences) + "."
        else:
            uses = "Medicinal uses are currently being researched and verified from Ayurvedic records."
            
    # Split uses into bullet points
    medicinal_uses = [s.strip() + "." for s in str(uses).split('. ') if s.strip() and s.strip() != '.']
    if not medicinal_uses:
        medicinal_uses = [str(uses)]
        
    habitat = row.get('Habitat')
    if pd.isna(habitat):
        habitat = row.get('Indian_distribution')
    if pd.isna(habitat) or not str(habitat).strip():
        habitat = "Grows in various regions across the Indian subcontinent."
        
    category, tags = get_category_and_tags(str(uses) + " " + str(summary))
    
    # 2 & 3. Process Images with Comma Split and Genus Heuristic
    all_extracted_images = []
    import re
    for i in range(5):
        img_col = f'ImageFile_{i}'
        if img_col in row and not pd.isna(row[img_col]):
            raw_str = str(row[img_col]).strip()
            lower_str = raw_str.lower()
            ext_count = lower_str.count('.jpg') + lower_str.count('.jpeg') + lower_str.count('.png') + lower_str.count('.gif')
            
            if ext_count > 1:
                matches = re.findall(r'([^,"]+\.(?:jpg|jpeg|png|gif))', raw_str, flags=re.IGNORECASE)
                if matches:
                    for m in matches:
                        filename = m.strip().strip("'").strip('"')
                        if filename:
                            all_extracted_images.append(filename)
                else:
                    all_extracted_images.append(raw_str.strip().strip("'").strip('"'))
            else:
                filename = raw_str.strip().strip("'").strip('"')
                if filename and filename.lower() != 'nan' and filename.lower().endswith(('.jpg', '.jpeg', '.png', '.gif')):
                    all_extracted_images.append(filename)
    
    # Filter using botanical heuristic
    valid_images = []
    for filename in all_extracted_images:
        filename_lower = filename.lower()
        if genus and genus in filename_lower:
            valid_images.append(filename)
            
    # Fallback if strict filter removed everything
    if not valid_images and all_extracted_images:
        valid_images.append(all_extracted_images[0])
            
    images = []
    # Deduplicate while preserving order
    seen = set()
    for filename in valid_images:
        if filename not in seen:
            seen.add(filename)
            safe_filename = filename.replace(" ", "_")
            url = f"https://commons.wikimedia.org/wiki/Special:FilePath/{urllib.parse.quote(safe_filename)}?width=600"
            images.append(url)
            if len(images) == 5:
                break

    plant = {
        "id": int(row.get('PlantID', idx + 1)) if not pd.isna(row.get('PlantID')) else idx + 1,
        "name": str(common_name).title(),
        "botanicalName": bot_str,
        "category": category,
        "habitat": str(habitat),
        "description": str(summary),
        "medicinalUses": medicinal_uses,
        "cultivation": "Detailed cultivation methods are documented in traditional agricultural texts.",
        "color": random.choice(colors),
        "tags": tags,
        "images": images,
        "taxonomy": {
            "family": str(row.get('Taxon_Family', 'Unknown')),
            "class": str(row.get('Taxon_Class', 'Unknown')),
            "order": str(row.get('Taxon_Order', 'Unknown'))
        },
        "conservation_status": str(row.get('IUCN_conservation_status', 'Not Evaluated'))
    }
    plants.append(plant)

# Save to JSON
with open(output_json, 'w', encoding='utf-8') as f:
    json.dump(plants, f, indent=2, ensure_ascii=False)

print(f"Processed {len(plants)} plants. Output saved to {output_json}")
