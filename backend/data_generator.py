import pandas as pd
import numpy as np

categories = {
    'road': ['materials', 'labor', 'equipment', 'permits'],
    'hospital': ['medicines', 'equipment', 'staff', 'facilities'],
    'house': ['materials', 'labor', 'design', 'utilities']
}

def generate_data(num_samples=1000):
    data = []
    for _ in range(num_samples):
        project_type = np.random.choice(list(categories.keys()))
        entry = {'project_type': project_type}
        
        # Common parameters
        entry['duration'] = np.random.randint(3, 24)
        
        # Project-specific parameters
        if project_type == 'road':
            entry.update({
                'length_km': np.random.uniform(1, 50),
                'avg_traffic': np.random.randint(100, 50000),
                'lanes': np.random.choice([2, 4, 6])
            })
            base_cost = entry['length_km'] * 500000 * (1 + entry['avg_traffic']/10000) * (entry['lanes']/2)
            
        elif project_type == 'hospital':
            entry.update({
                'beds': np.random.randint(50, 1000),
                'special_units': np.random.randint(1, 10),
                'floors': np.random.randint(2, 20)
            })
            base_cost = entry['beds'] * 15000 * entry['floors'] * (1 + entry['special_units']*0.2)
            
        elif project_type == 'house':
            entry.update({
                'area_sqm': np.random.uniform(100, 1000),
                'house_floors': np.random.randint(1, 4),
                'rooms': np.random.randint(2, 10)
            })
            base_cost = entry['area_sqm'] * 2000 * entry['house_floors'] * (1 + entry['rooms']*0.1)
        
        # Generate breakdown
        breakdown = {cat: np.random.uniform(0.1, 0.5) for cat in categories[project_type]}
        total = sum(breakdown.values())
        breakdown = {k: round(v/total, 2) for k,v in breakdown.items()}
        
        entry['total_budget'] = round(base_cost, 2)
        entry.update(breakdown)
        data.append(entry)
    
    df = pd.DataFrame(data)
    df.to_csv('projects.csv', index=False)

if __name__ == '__main__':
    generate_data()