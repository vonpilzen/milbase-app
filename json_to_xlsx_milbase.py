
import os
import json
import pandas as pd
import re

def clean_string(s):
    if not isinstance(s, str):
        return s
    return re.sub(r'[/\*?\[\]:]', '_', s)

def main():
    base_dirs = ['DB/cmano_db_json', 'DB/cmano_db_cw']
    all_records = []

    type_translations_py = {
        'submarine': 'Submarino',
        'aircraft': 'Avión',
        'ship': 'Barco',
        'facility': 'Instalación',
        'sensor': 'Sensor',
        'weapon': 'Arma'
    }
    
    print("Starting enhanced JSON processing for milbase...")

    for base_dir in base_dirs:
        if not os.path.exists(base_dir):
            continue
        
        for type_dir in os.listdir(base_dir):
            type_dir_path = os.path.join(base_dir, type_dir)
            if not os.path.isdir(type_dir_path):
                continue
            
            for country_dir in os.listdir(type_dir_path):
                country_dir_path = os.path.join(type_dir_path, country_dir)
                if not os.path.isdir(country_dir_path):
                    continue
                
                country = country_dir
                record_type = type_dir

                for file in os.listdir(country_dir_path):
                    if file.endswith('.json'):
                        file_id = file.replace('.json', '')
                        file_path = os.path.join(country_dir_path, file)
                        
                        try:
                            with open(file_path, 'r', encoding='utf-8') as f:
                                data = json.load(f)
                        except Exception as e:
                            print(f"Could not process {file_path}: {e}")
                            continue

                        name = data.get('name', '')
                        description = data.get('description', '')

                        item_type = type_translations_py.get(record_type.lower(), record_type.capitalize())
                        
                        table1_data = data.get('table_1', [])
                        table2_data = data.get('table_2', [])
                        table3_data = data.get('table_3', [])

                        # Combine all detailed data into a single JSON string for the 'RawData' column
                        raw_data_payload = {
                            "General": table1_data,
                            "Sensores y EW": table2_data,
                            "Armas y Cargas": table3_data
                        }
                        raw_data_str = json.dumps(raw_data_payload, ensure_ascii=False)

                        # Extract main type from table1 if available, otherwise use folder name
                        type_from_table = next((v for d in table1_data for k, v in d.items() if k.strip().lower() == 'general data:'), item_type)
                        
                        # Translate type if it's in english
                        if type_from_table.lower() in type_translations_py:
                             final_type = type_translations_py[type_from_table.lower()]
                        else:
                             final_type = type_from_table


                        record = {
                            'ID': file_id,
                            'Country': clean_string(country),
                            'Name': clean_string(name),
                            'Type': clean_string(final_type),
                            'Description': clean_string(description),
                            'RawData': raw_data_str
                        }
                        all_records.append(record)

    if not all_records:
        print("No JSON records found. Exiting.")
        return

    print(f"Processed {len(all_records)} records. Creating XLSX file...")

    try:
        df = pd.DataFrame(all_records)
        output_file = 'milbase/milbase_database.xlsx'
        df.to_excel(output_file, index=False, engine='openpyxl')
        print(f"Successfully created {output_file}")
    except Exception as e:
        print(f"An error occurred while creating the Excel file: {e}")

if __name__ == '__main__':
    main()
