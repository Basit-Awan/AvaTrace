from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestRegressor
import pandas as pd
import joblib

PROJECT_FEATURES = {
    'road': ['length_km', 'avg_traffic', 'lanes'],
    'hospital': ['beds', 'special_units', 'floors'],
    'house': ['area_sqm', 'house_floors', 'rooms']
}

def train_model():
    data = pd.read_csv('projects.csv')
    
    X = pd.DataFrame(index=data.index)
    for project_type in PROJECT_FEATURES:
        mask = data['project_type'] == project_type
        for feature in PROJECT_FEATURES[project_type]:
            X.loc[mask, f"{project_type}_{feature}"] = data[feature]
    
    X = X.fillna(0)
    X['duration'] = data['duration']
    X['project_type'] = data['project_type']
    
    preprocessor = ColumnTransformer([
        ('project_type', OneHotEncoder(), ['project_type']),
        ('scaler', StandardScaler(), X.columns.difference(['project_type']))
    ])
    
    X_processed = preprocessor.fit_transform(X)
    model = RandomForestRegressor(n_estimators=100, random_state=42)
    model.fit(X_processed, data['total_budget'])
    
    joblib.dump(model, 'model.joblib')
    joblib.dump(preprocessor, 'preprocessor.joblib')

if __name__ == '__main__':
    train_model()