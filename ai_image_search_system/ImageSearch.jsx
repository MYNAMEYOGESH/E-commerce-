import React, { useState } from 'react';
import axios from 'axios';

const ImageSearch = () => {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  // Handle local file selection
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setResult(null);
      setErrorMsg('');
    }
  };

  // Perform search query
  const handleUpload = async () => {
    if (!selectedFile) return;

    setLoading(true);
    setErrorMsg('');
    setResult(null);

    const formData = new FormData();
    formData.append('image', selectedFile);

    try {
      const response = await axios.post('/api/image-search', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (response.data.status === 'success') {
        setResult(response.data.match);
      } else {
        // Triggers: "Product Not Available"
        setErrorMsg('Product Not Available');
      }
    } catch (err) {
      console.error('Frontend search error:', err);
      setErrorMsg('Failed to complete visual search. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const clearSearch = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setResult(null);
    setErrorMsg('');
  };

  return (
    <div style={styles.container}>
      <h2 style={styles.title}>Visual Search Studio</h2>
      <p style={styles.subtitle}>Upload a photo to find matching products in our boutique catalog.</p>
      
      <div style={styles.uploadBox}>
        {!previewUrl ? (
          <label style={styles.dropZone}>
            <span style={styles.uploadIcon}>📷</span>
            <span style={styles.uploadText}>Click to upload image</span>
            <span style={styles.uploadSubtext}>Supports JPEG, PNG, WEBP</span>
            <input type="file" accept="image/*" onChange={handleFileChange} style={styles.hiddenInput} />
          </label>
        ) : (
          <div style={styles.previewContainer}>
            <img src={previewUrl} alt="Upload Preview" style={styles.previewImage} />
            <button onClick={clearSearch} style={styles.clearButton} title="Clear Image">✕</button>
          </div>
        )}
      </div>

      {previewUrl && !result && !errorMsg && (
        <button onClick={handleUpload} disabled={loading} style={styles.searchButton}>
          {loading ? 'Analyzing styles...' : 'Search Matching Clothes'}
        </button>
      )}

      {loading && (
        <div style={styles.loaderContainer}>
          <div style={styles.spinner}></div>
          <p style={styles.loadingText}>Scanning similarity indices...</p>
        </div>
      )}

      {result && (
        <div style={styles.resultCard}>
          <div style={styles.badgeSuccess}>✔ PERFECT MATCH FOUND</div>
          <div style={styles.resultDetails}>
            <div style={styles.resultInfo}>
              <h4 style={styles.productName}>{result.name}</h4>
              <p style={styles.productPrice}>₹{result.price}</p>
              <p style={styles.productMeta}>
                Confidence Match: <strong>{(result.similarity * 100).toFixed(1)}%</strong>
              </p>
            </div>
            {/* Display static image using Express path */}
            <img 
              src={`http://localhost:5000/images/${result.path.replace('IMG/', '')}`} 
              alt={result.name} 
              style={styles.matchedImage} 
            />
          </div>
        </div>
      )}

      {errorMsg && (
        <div style={styles.errorBox}>
          <span style={styles.errorIcon}>❌</span>
          <h3 style={styles.errorTitle}>{errorMsg}</h3>
          <p style={styles.errorSubtitle}>No close matches were found in our boutique database.</p>
        </div>
      )}
    </div>
  );
};

const styles = {
  container: {
    maxWidth: '550px',
    margin: '60px auto',
    padding: '30px',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    borderRadius: '16px',
    boxShadow: '0 10px 30px rgba(0,0,0,0.06)',
    border: '1px solid #eaeaea',
    backgroundColor: '#ffffff',
  },
  title: {
    textAlign: 'center',
    color: '#1a1a1a',
    margin: '0 0 8px 0',
    fontFamily: 'Georgia, serif',
    fontSize: '28px',
  },
  subtitle: {
    textAlign: 'center',
    color: '#666',
    fontSize: '14px',
    margin: '0 0 24px 0',
  },
  uploadBox: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '220px',
    borderRadius: '12px',
    backgroundColor: '#fbfbfb',
    border: '2px dashed #cccccc',
    padding: '12px',
  },
  dropZone: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    cursor: 'pointer',
    width: '100%',
    padding: '40px 20px',
  },
  hiddenInput: {
    display: 'none',
  },
  uploadIcon: {
    fontSize: '36px',
    marginBottom: '10px',
  },
  uploadText: {
    fontSize: '16px',
    fontWeight: 'bold',
    color: '#007bff',
    marginBottom: '4px',
  },
  uploadSubtext: {
    fontSize: '12px',
    color: '#999',
  },
  previewContainer: {
    position: 'relative',
    borderRadius: '8px',
    overflow: 'hidden',
    boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
  },
  previewImage: {
    width: '100%',
    maxHeight: '260px',
    objectFit: 'contain',
    display: 'block',
  },
  clearButton: {
    position: 'absolute',
    top: '8px',
    right: '8px',
    border: 'none',
    borderRadius: '50%',
    width: '28px',
    height: '28px',
    backgroundColor: 'rgba(0,0,0,0.5)',
    color: '#fff',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '12px',
    transition: 'background-color 0.2s',
  },
  searchButton: {
    display: 'block',
    width: '100%',
    marginTop: '16px',
    padding: '14px 20px',
    backgroundColor: '#1a1a1a',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    fontWeight: 'bold',
    fontSize: '16px',
    transition: 'all 0.2s',
  },
  loaderContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    marginTop: '20px',
  },
  spinner: {
    width: '28px',
    height: '28px',
    border: '3px solid rgba(0,0,0,0.1)',
    borderTopColor: '#007bff',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  loadingText: {
    marginTop: '8px',
    color: '#555',
    fontSize: '14px',
  },
  resultCard: {
    marginTop: '24px',
    borderRadius: '12px',
    border: '1px solid #c2e7d9',
    backgroundColor: '#f4fbf7',
    overflow: 'hidden',
  },
  badgeSuccess: {
    backgroundColor: '#137333',
    color: '#ffffff',
    padding: '8px 16px',
    fontSize: '11px',
    fontWeight: 'bold',
    letterSpacing: '1px',
  },
  resultDetails: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: '16px',
    alignItems: 'center',
  },
  resultInfo: {
    flex: '1',
    marginRight: '16px',
  },
  productName: {
    margin: '0 0 6px 0',
    fontSize: '18px',
    color: '#202124',
    fontFamily: 'Georgia, serif',
  },
  productPrice: {
    margin: '0 0 10px 0',
    fontSize: '20px',
    fontWeight: 'bold',
    color: '#c5221f',
  },
  productMeta: {
    margin: 0,
    fontSize: '12px',
    color: '#5f6368',
  },
  matchedImage: {
    width: '100px',
    height: '130px',
    objectFit: 'cover',
    borderRadius: '6px',
    boxShadow: '0 2px 6px rgba(0,0,0,0.08)',
  },
  errorBox: {
    marginTop: '24px',
    padding: '24px 16px',
    borderRadius: '12px',
    backgroundColor: '#fdf3f2',
    border: '1px solid #fad2cf',
    textAlign: 'center',
  },
  errorIcon: {
    fontSize: '24px',
    display: 'block',
    marginBottom: '8px',
  },
  errorTitle: {
    color: '#c5221f',
    margin: '0 0 4px 0',
    fontSize: '18px',
  },
  errorSubtitle: {
    color: '#666',
    margin: 0,
    fontSize: '13px',
  },
};

export default ImageSearch;
