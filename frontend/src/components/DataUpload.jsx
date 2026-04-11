import React, { useState, useRef } from 'react'
import { Upload, X, CheckCircle, AlertCircle, BarChart3, Activity, Target, LineChart } from 'lucide-react'

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

const LineSeries = ({ data, color = '#21cfa4', strokeWidth = 2, height = 180, padding = 12 }) => {
  if (!data?.length) return null

  const values = data.map((d) => d.value)
  const minY = Math.min(...values)
  const maxY = Math.max(...values)
  const spanY = maxY - minY || 1
  const width = Math.max(data.length - 1, 1)

  const points = data
    .map((d, i) => {
      const x = padding + (width === 0 ? 0 : (i / width) * (300 - padding * 2))
      const y = padding + ((maxY - d.value) / spanY) * (height - padding * 2)
      return `${x},${y}`
    })
    .join(' ')

  return (
    <svg width="300" height={height} className="w-full">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        points={points}
      />
    </svg>
  )
}

export default function DataUpload({ token }) {
  const [uploadedFiles, setUploadedFiles] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [selectedFile, setSelectedFile] = useState(null)
  const [datasetName, setDatasetName] = useState('')
  const [datasetDesc, setDatasetDesc] = useState('')
  const [showUploadForm, setShowUploadForm] = useState(false)
  const fileInputRef = useRef(null)
  const [operationInProgress, setOperationInProgress] = useState({})
  const [operationResults, setOperationResults] = useState(null)
  const [showResultsModal, setShowResultsModal] = useState(false)

  const resetMessages = () => {
    setError('')
    setMessage('')
  }

  const fetchUploadedFiles = async () => {
    try {
      const res = await fetch(`${API_BASE}/forecast/uploads`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })
      const data = await res.json()
      if (res.ok) {
        setUploadedFiles(data.uploads || [])
      }
    } catch (err) {
      console.error('Failed to fetch uploads:', err)
    }
  }

  React.useEffect(() => {
    if (token) {
      fetchUploadedFiles()
    }
  }, [token])

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Validate file type
    if (!file.name.endsWith('.csv')) {
      setError('Only CSV files are supported.')
      return
    }

    setSelectedFile(file)
    setError('')
    setMessage('')
  }

  const handleUpload = async () => {
    if (!selectedFile) {
      setError('Please select a file.')
      return
    }

    setLoading(true)
    resetMessages()

    try {
      const formData = new FormData()
      formData.append('file', selectedFile)
      if (datasetName) formData.append('dataset_name', datasetName)
      if (datasetDesc) formData.append('dataset_description', datasetDesc)

      const res = await fetch(`${API_BASE}/forecast/upload`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.detail || 'Upload failed')
      }

      setMessage(`File uploaded successfully! ${data.row_count} rows detected.`)
      setSelectedFile(null)
      setDatasetName('')
      setDatasetDesc('')
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
      setShowUploadForm(false)
      await fetchUploadedFiles()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (fileId) => {
    if (!window.confirm('Are you sure you want to delete this file?')) return

    try {
      const res = await fetch(`${API_BASE}/forecast/upload/${fileId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (res.ok) {
        setMessage('File deleted successfully.')
        await fetchUploadedFiles()
      } else {
        const data = await res.json()
        throw new Error(data.detail || 'Delete failed')
      }
    } catch (err) {
      setError(err.message)
    }
  }

  const startOperation = (fileId, operation) => {
    setOperationInProgress({
      fileId,
      operation,
      loading: true,
    })
  }

  const endOperation = () => {
    setOperationInProgress({})
  }

  const handleForecast = async (fileId) => {
    startOperation(fileId, 'forecast')
    try {
      const res = await fetch(`${API_BASE}/forecast/upload-forecast`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          file_id: fileId,
          h: 7,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.detail || 'Forecast failed')
      }

      setOperationResults({
        type: 'forecast',
        data,
      })
      setShowResultsModal(true)
    } catch (err) {
      setError(err.message)
    } finally {
      endOperation()
    }
  }

  const handleRiskAnalysis = async (fileId) => {
    startOperation(fileId, 'risk')
    try {
      const res = await fetch(`${API_BASE}/forecast/upload-risk`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          file_id: fileId,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.detail || 'Risk analysis failed')
      }

      setOperationResults({
        type: 'risk',
        data,
      })
      setShowResultsModal(true)
    } catch (err) {
      setError(err.message)
    } finally {
      endOperation()
    }
  }

  const handleBacktest = async (fileId) => {
    startOperation(fileId, 'backtest')
    try {
      const res = await fetch(`${API_BASE}/forecast/upload-backtest`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          file_id: fileId,
          initial_capital: 10000,
          sma_short: 20,
          sma_long: 50,
          ema_period: 12,
          rsi_period: 14,
          rsi_oversold: 30,
          rsi_overbought: 70,
          use_sma: true,
          use_rsi: true,
          use_macd: false,
          use_bb: false,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.detail || 'Backtest failed')
      }

      setOperationResults({
        type: 'backtest',
        data,
      })
      setShowResultsModal(true)
    } catch (err) {
      setError(err.message)
    } finally {
      endOperation()
    }
  }

  // Results Modal
  const renderResultsModal = () => {
    if (!showResultsModal || !operationResults) return null

    const { type, data } = operationResults

    return (
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
          {/* Modal Header */}
          <div className="flex items-center justify-between p-6 border-b border-[#1f1f24] sticky top-0 bg-[#0f0f12]">
            <h3 className="text-xl font-bold text-white flex items-center">
              {type === 'forecast' && <Activity className="w-5 h-5 mr-2 text-[#1cd4a8]" />}
              {type === 'risk' && <AlertCircle className="w-5 h-5 mr-2 text-[#1cd4a8]" />}
              {type === 'backtest' && <Target className="w-5 h-5 mr-2 text-[#1cd4a8]" />}
              {type === 'forecast' && 'Forecast Results'}
              {type === 'risk' && 'Risk Analysis Results'}
              {type === 'backtest' && 'Backtest Results'}
            </h3>
            <button
              onClick={() => setShowResultsModal(false)}
              className="text-gray-400 hover:text-white"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Modal Content */}
          <div className="p-6 space-y-6">
            {type === 'forecast' && (
              <>
                {data.historical && data.historical.length > 0 && (
                  <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
                    <h4 className="font-semibold text-white mb-3 flex items-center">
                      <LineChart className="w-4 h-4 mr-2 text-[#1cd4a8]" />
                      Historical Data
                    </h4>
                    <LineSeries
                      data={data.historical.map((d) => ({ date: d.date, value: d.close }))}
                      color="#1cd4a8"
                      height={200}
                    />
                  </div>
                )}

                {data.forecast && data.forecast.length > 0 && (
                  <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
                    <h4 className="font-semibold text-white mb-3 flex items-center">
                      <Activity className="w-4 h-4 mr-2 text-green-400" />
                      7-Day Forecast
                    </h4>
                    <LineSeries
                      data={data.forecast.map((d) => ({ date: d.date, value: d.forecast }))}
                      color="#10b981"
                      height={200}
                    />
                    <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
                      {data.forecast.slice(0, 4).map((point, idx) => (
                        <div key={idx} className="bg-[#0f0f12] rounded-lg p-3 text-center">
                          <p className="text-xs text-gray-400 mb-1">Day {idx + 1}</p>
                          <p className="text-lg font-bold text-[#1cd4a8]">
                            {parseFloat(point.forecast).toFixed(2)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {data.forecast_error && (
                  <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-4 flex items-start">
                    <AlertCircle className="w-5 h-5 text-yellow-400 mr-2 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-yellow-400">{data.forecast_error}</p>
                  </div>
                )}
              </>
            )}

            {type === 'risk' && (
              <>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4 text-center">
                    <p className="text-xs text-gray-400 mb-1">Risk Category</p>
                    <p className="text-lg font-bold text-[#1cd4a8]">{data.risk_category}</p>
                  </div>
                  <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4 text-center">
                    <p className="text-xs text-gray-400 mb-1">Risk Score</p>
                    <p className="text-lg font-bold text-white">{data.risk_score}/3</p>
                  </div>
                  <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4 text-center">
                    <p className="text-xs text-gray-400 mb-1">Volatility Score</p>
                    <p className="text-lg font-bold text-white">{parseFloat(data.volatility_score).toFixed(2)}</p>
                  </div>
                  <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4 text-center">
                    <p className="text-xs text-gray-400 mb-1">Max Drawdown</p>
                    <p className="text-lg font-bold text-red-400">{parseFloat(data.max_drawdown).toFixed(2)}%</p>
                  </div>
                  <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4 text-center">
                    <p className="text-xs text-gray-400 mb-1">Sharpe Ratio</p>
                    <p className="text-lg font-bold text-green-400">{parseFloat(data.sharpe_ratio).toFixed(2)}</p>
                  </div>
                  <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4 text-center">
                    <p className="text-xs text-gray-400 mb-1">Volatility Trend</p>
                    <p className="text-lg font-bold text-white">{data.volatility_trend}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
                    <p className="text-sm text-gray-400 mb-2">Recent Volatility</p>
                    <p className="text-2xl font-bold text-[#1cd4a8]">{parseFloat(data.recent_volatility).toFixed(2)}%</p>
                  </div>
                  <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
                    <p className="text-sm text-gray-400 mb-2">Mean Daily Return</p>
                    <p className={`text-2xl font-bold ${data.mean_daily_return >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {parseFloat(data.mean_daily_return).toFixed(4)}%
                    </p>
                  </div>
                </div>
              </>
            )}

            {type === 'backtest' && (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4 text-center">
                    <p className="text-xs text-gray-400 mb-1">Total Return</p>
                    <p className={`text-2xl font-bold ${data.total_return >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {parseFloat(data.total_return).toFixed(2)}%
                    </p>
                  </div>
                  <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4 text-center">
                    <p className="text-xs text-gray-400 mb-1">Win Rate</p>
                    <p className="text-2xl font-bold text-white">{parseFloat(data.win_rate).toFixed(1)}%</p>
                  </div>
                  <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4 text-center">
                    <p className="text-xs text-gray-400 mb-1">Total Trades</p>
                    <p className="text-2xl font-bold text-white">{data.num_trades}</p>
                  </div>
                  <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4 text-center">
                    <p className="text-xs text-gray-400 mb-1">Max Drawdown</p>
                    <p className="text-2xl font-bold text-red-400">{parseFloat(data.max_drawdown).toFixed(2)}%</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4 text-center">
                    <p className="text-xs text-gray-400 mb-1">Profitable Trades</p>
                    <p className="text-lg font-bold text-green-400">{data.profitable_trades}</p>
                  </div>
                  <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4 text-center">
                    <p className="text-xs text-gray-400 mb-1">Losing Trades</p>
                    <p className="text-lg font-bold text-red-400">{data.losing_trades}</p>
                  </div>
                  <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4 text-center">
                    <p className="text-xs text-gray-400 mb-1">Avg P/L per Trade</p>
                    <p className={`text-lg font-bold ${data.avg_profit_per_trade >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {parseFloat(data.avg_profit_per_trade).toFixed(2)}%
                    </p>
                  </div>
                </div>

                {data.equity_curve && data.equity_curve.length > 0 && (
                  <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-4">
                    <h4 className="font-semibold text-white mb-3">Equity Curve</h4>
                    <LineSeries
                      data={data.equity_curve.map((val, idx) => ({ date: idx, value: val }))}
                      color="#1cd4a8"
                      height={200}
                    />
                  </div>
                )}

                <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-4 flex items-start">
                  <AlertCircle className="w-5 h-5 text-yellow-400 mr-2 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-yellow-400">
                    Past performance does not guarantee future results. Backtest results are based on historical data.
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {renderResultsModal()}

      {/* Rest of component... */}
      {/* Upload Form Section */}
      <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-bold text-white flex items-center">
            <Upload className="w-5 h-5 mr-2 text-[#1cd4a8]" />
            Upload Your Data
          </h3>
          <button
            onClick={() => setShowUploadForm(!showUploadForm)}
            className="text-sm text-[#1cd4a8] hover:text-[#15a67e] transition-colors"
          >
            {showUploadForm ? 'Hide' : 'Show'}
          </button>
        </div>

        {showUploadForm && (
          <div className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-6">
            <p className="text-sm text-gray-400 mb-4">
              Upload a CSV file with OHLCV data (Open, High, Low, Close, Volume, Date columns required).
            </p>

            <div className="border-2 border-dashed border-[#1f1f24] rounded-lg p-8 text-center hover:border-[#1cd4a8]/50 transition-colors cursor-pointer"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="w-8 h-8 text-[#1cd4a8] mx-auto mb-3" />
              <p className="text-white font-medium mb-1">Click to upload or drag and drop</p>
              <p className="text-xs text-gray-400">CSV file only</p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                onChange={handleFileSelect}
                className="hidden"
              />
            </div>

            {selectedFile && (
              <div className="mt-4 bg-green-500/10 border border-green-500/20 rounded-lg p-4 flex items-center justify-between">
                <span className="text-green-400 flex items-center">
                  <CheckCircle className="w-4 h-4 mr-2" />
                  {selectedFile.name}
                </span>
                <button
                  onClick={() => {
                    setSelectedFile(null)
                    setDatasetName('')
                    setDatasetDesc('')
                    if (fileInputRef.current) fileInputRef.current.value = ''
                  }}
                  className="text-gray-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {selectedFile && (
              <div className="mt-4 space-y-3 mb-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Dataset Name (Optional)</label>
                  <input
                    type="text"
                    value={datasetName}
                    onChange={(e) => setDatasetName(e.target.value)}
                    placeholder="e.g. NEPSE Tech Stocks 2023"
                    className="w-full bg-[#0f0f12] border border-[#1f1f24] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#1cd4a8]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Description (Optional)</label>
                  <textarea
                    value={datasetDesc}
                    onChange={(e) => setDatasetDesc(e.target.value)}
                    placeholder="Short description of this dataset..."
                    rows={2}
                    className="w-full bg-[#0f0f12] border border-[#1f1f24] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#1cd4a8]"
                  />
                </div>
              </div>
            )}

            <button
              onClick={handleUpload}
              disabled={!selectedFile || loading}
              className="w-full mt-4 bg-[#1cd4a8] hover:bg-[#15a67e] text-black font-semibold py-2.5 rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <Activity className="w-4 h-4 inline mr-2 animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4 inline mr-2" />
                  Upload File
                </>
              )}
            </button>

            {message && (
              <div className="mt-4 bg-green-500/10 border border-green-500/20 text-green-400 px-4 py-3 rounded-lg flex items-start">
                <CheckCircle className="w-5 h-5 mr-2 flex-shrink-0 mt-0.5" />
                <span>{message}</span>
              </div>
            )}
            {error && (
              <div className="mt-4 bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-lg flex items-start">
                <AlertCircle className="w-5 h-5 mr-2 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Uploaded Files List */}
      {uploadedFiles.length > 0 && (
        <div className="bg-[#0f0f12] border border-[#1f1f24] rounded-xl p-6">
          <h3 className="text-xl font-bold text-white mb-4 flex items-center">
            <BarChart3 className="w-5 h-5 mr-2 text-[#1cd4a8]" />
            Your Uploaded Datasets ({uploadedFiles.length})
          </h3>

          <div className="space-y-4">
            {uploadedFiles.map((file) => (
              <div
                key={file.file_id}
                className="bg-[#0a0a0f] border border-[#1f1f24] rounded-lg p-5 hover:border-[#1cd4a8]/30 transition-all"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <h4 className="font-semibold text-white text-lg mb-1">
                      {file.dataset_name || 'Dataset'}
                    </h4>
                    {file.dataset_description && (
                      <p className="text-sm text-gray-300 mb-1">{file.dataset_description}</p>
                    )}
                    <p className="text-xs text-gray-400">ID: {file.file_id.substring(0, 8)}...</p>
                  </div>
                  <button
                    onClick={() => handleDelete(file.file_id)}
                    className="text-gray-400 hover:text-red-400 transition-colors"
                    title="Delete file"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                  <div className="bg-[#0f0f12] rounded-lg p-3">
                    <p className="text-xs text-gray-400 mb-1">Rows</p>
                    <p className="text-lg font-bold text-white">{file.row_count}</p>
                  </div>
                  <div className="bg-[#0f0f12] rounded-lg p-3">
                    <p className="text-xs text-gray-400 mb-1">Date Range</p>
                    <p className="text-sm font-medium text-[#1cd4a8]">
                      {file.date_range.start} to {file.date_range.end}
                    </p>
                  </div>
                  <div className="bg-[#0f0f12] rounded-lg p-3">
                    <p className="text-xs text-gray-400 mb-1">Columns</p>
                    <p className="text-sm font-medium text-white">{file.columns.length}</p>
                  </div>
                  <div className="bg-[#0f0f12] rounded-lg p-3">
                    <p className="text-xs text-gray-400 mb-1">Columns</p>
                    <p className="text-xs font-mono text-gray-300">{file.columns.join(', ')}</p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <button
                    onClick={() => handleForecast(file.file_id)}
                    disabled={operationInProgress.loading}
                    className="bg-[#1cd4a8]/10 hover:bg-[#1cd4a8]/20 border border-[#1cd4a8]/30 text-[#1cd4a8] px-4 py-2.5 rounded-lg transition-all text-sm font-medium flex items-center justify-center disabled:opacity-50"
                    title="Generate forecast using TimeGPT"
                  >
                    <Activity className="w-4 h-4 mr-2" />
                    Forecast
                  </button>

                  <button
                    onClick={() => handleRiskAnalysis(file.file_id)}
                    disabled={operationInProgress.loading}
                    className="bg-[#1cd4a8]/10 hover:bg-[#1cd4a8]/20 border border-[#1cd4a8]/30 text-[#1cd4a8] px-4 py-2.5 rounded-lg transition-all text-sm font-medium flex items-center justify-center disabled:opacity-50"
                    title="Analyze risk metrics"
                  >
                    <AlertCircle className="w-4 h-4 mr-2" />
                    Risk Analysis
                  </button>

                  <button
                    onClick={() => handleBacktest(file.file_id)}
                    disabled={operationInProgress.loading}
                    className="bg-[#1cd4a8]/10 hover:bg-[#1cd4a8]/20 border border-[#1cd4a8]/30 text-[#1cd4a8] px-4 py-2.5 rounded-lg transition-all text-sm font-medium flex items-center justify-center disabled:opacity-50"
                    title="Run backtesting strategies"
                  >
                    <Target className="w-4 h-4 mr-2" />
                    Backtest
                  </button>
                </div>

                {/* Operation Status Info */}
                {operationInProgress.fileId === file.file_id && operationInProgress.loading && (
                  <div className="mt-4 bg-blue-500/10 border border-blue-500/20 rounded-lg p-3 flex items-center">
                    <Activity className="w-4 h-4 mr-2 text-blue-400 animate-spin" />
                    <span className="text-sm text-blue-400">
                      Running {operationInProgress.operation} analysis...
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {uploadedFiles.length === 0 && !showUploadForm && (
        <div className="bg-[#0f0f12] border border-[#1f1f24] border-dashed rounded-xl p-12 text-center">
          <Upload className="w-12 h-12 text-gray-500 mx-auto mb-3 opacity-50" />
          <p className="text-gray-400 mb-2">No datasets uploaded yet</p>
          <p className="text-sm text-gray-500 mb-4">Upload your OHLCV CSV data to get started</p>
          <button
            onClick={() => setShowUploadForm(true)}
            className="inline-block bg-[#1cd4a8] hover:bg-[#15a67e] text-black font-semibold py-2.5 px-6 rounded-lg transition-all"
          >
            Upload Your First File
          </button>
        </div>
      )}
    </div>
  )
}
