"""
Data cleaning utilities for financial time series data.
References the data cleaning approach from demo.ipynb.
"""

import pandas as pd
from typing import Optional, Tuple


def standardize_column_names(df: pd.DataFrame) -> Tuple[pd.DataFrame, str, str]:
    """
    Standardize column names to lowercase.
    Handles inconsistent naming across CSV files (Date vs date, Close vs close, etc.).
    
    Args:
        df: Input dataframe
    
    Returns:
        Tuple of (standardized dataframe, date_column, price_column)
    """
    df = df.copy()
    
    # Convert all columns to lowercase
    df.columns = df.columns.str.lower()
    
    # Map common variations
    column_mapping = {
        'datum': 'date',
        'datetime': 'date',
        'timestamp': 'date',
        'price': 'close',
        'adj close': 'close',
        'closing': 'close',
        'closing price': 'close',
    }
    
    # Rename columns if they match common variations
    df = df.rename(columns={
        col: column_mapping.get(col, col) for col in df.columns
    })
    
    # Return standardized df and confirmed column names
    date_col = 'date' if 'date' in df.columns else None
    price_col = 'close' if 'close' in df.columns else None
    
    if not date_col or not price_col:
        available_cols = ', '.join(df.columns)
        raise ValueError(
            f"Could not find 'date' and 'close' columns. "
            f"Available columns: {available_cols}"
        )
    
    return df, date_col, price_col


def clean_financial_data(
    df: pd.DataFrame,
    date_column: str = "date",
    price_column: str = "close",
    fill_method: str = "ffill"
) -> pd.DataFrame:
    """
    Clean financial time series data following the demo.ipynb approach.
    
    Steps performed:
    1. Standardize column names (handle Date vs date, Close vs close, etc.)
    2. Drop duplicates on date column (keep first occurrence)
    3. Sort by date
    4. Normalize dates to remove time component
    5. Handle null values
    6. Fill gaps with forward fill method
    
    Args:
        df: Input dataframe with financial data
        date_column: Name of the date column
        price_column: Name of the price column (typically 'close')
        fill_method: Method to fill gaps ('ffill' for forward fill)
    
    Returns:
        Cleaned dataframe ready for forecasting
    """
    # First standardize column names
    df, date_column, price_column = standardize_column_names(df)
    df = df.copy()
    
    # Step 0: Coerce non-numeric values (e.g. '-', 'N/A') in numeric columns to NaN
    # so that the later fill step replaces them properly
    numeric_cols = ['open', 'high', 'low', 'close', 'volume']
    for col in numeric_cols:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors='coerce')
    
    # Step 1: Ensure date column is datetime
    df[date_column] = pd.to_datetime(df[date_column])
    
    # Step 2: Remove duplicates on date (keep first)
    df = df.drop_duplicates(subset=[date_column], keep='first')
    
    # Step 3: Sort by date
    df = df.sort_values(date_column).reset_index(drop=True)
    
    # Step 4: Normalize dates (remove time component)
    df[date_column] = df[date_column].dt.normalize()
    
    # Step 5: Remove rows with null values in key columns
    key_columns = [date_column, price_column]
    df = df.dropna(subset=key_columns)
    
    # Step 6: Fill gaps with forward fill method
    min_date = df[date_column].min()
    max_date = df[date_column].max()
    date_range = pd.date_range(start=min_date, end=max_date, freq='D')
    
    # Set date as index for reindexing
    df_indexed = df.set_index(date_column)
    df_filled = df_indexed.reindex(date_range)
    
    # Forward fill numeric columns
    numeric_columns = df_filled.select_dtypes(include=['number']).columns
    if fill_method == 'ffill':
        df_filled[numeric_columns] = df_filled[numeric_columns].ffill()
    elif fill_method == 'bfill':
        df_filled[numeric_columns] = df_filled[numeric_columns].bfill()
    else:
        df_filled[numeric_columns] = df_filled[numeric_columns].ffill()  # Default to ffill
    
    # Reset index
    df_filled = df_filled.reset_index()
    df_filled.columns = [date_column] + list(df_filled.columns[1:])
    
    return df_filled


def prepare_nixtla_format(
    df: pd.DataFrame,
    ticker: str,
    date_column: str = "date",
    price_column: str = "close"
) -> pd.DataFrame:
    """
    Prepare data in Nixtla TimeGPT format.
    
    Converts dataframe to format required by Nixtla client:
    - unique_id: ticker symbol
    - ds: datetime column
    - y: target price column
    - Optional: open, high, low, volume if available
    
    Args:
        df: Cleaned dataframe
        ticker: Stock ticker symbol
        date_column: Name of the date column
        price_column: Name of the price column
    
    Returns:
        Dataframe in Nixtla format
    """
    nixtla_df = pd.DataFrame({
        'unique_id': ticker,
        'ds': df[date_column],
        'y': df[price_column].astype('float64'),
    })
    
    # Include OHLCV columns if available (following demo.ipynb)
    optional_cols = ['open', 'high', 'low', 'volume']
    for col in optional_cols:
        if col in df.columns:
            nixtla_df[col] = df[col].astype('float64')
    
    return nixtla_df


def validate_cleaned_data(df: pd.DataFrame) -> bool:
    """
    Validate that cleaned data meets quality standards.
    
    Checks:
    - No duplicates in date column
    - No null values in key columns (ds, y)
    - Date column is sorted
    - Minimum data points (at least 50 for reliable forecasting)
    
    Args:
        df: Cleaned dataframe in Nixtla format
    
    Returns:
        True if data passes validation, False otherwise
    """
    # Check for duplicates
    if df['ds'].duplicated().any():
        print("Warning: Duplicate dates found in data")
        return False
    
    # Check for nulls in key columns
    if df[['ds', 'y']].isnull().any().any():
        print("Warning: Null values found in key columns")
        return False
    
    # Check if sorted
    if not df['ds'].is_monotonic_increasing:
        print("Warning: Data is not sorted by date")
        return False
    
    # Check minimum data points
    if len(df) < 50:
        print(f"Warning: Insufficient data points ({len(df)}). Recommend at least 50.")
        return False
    
    return True
