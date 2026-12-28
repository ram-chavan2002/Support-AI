import axios from 'axios'

// एकच axios "कर्मचारी" सगळीकडे वापरू
const api = axios.create({ baseURL: '/api' })

// प्रत्येक request जाण्यापूर्वी: token असेल तर जोडा
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Token expire झाला (401) तर परत login ला पाठवा
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !err.config.url.includes('/auth/login')) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

export default api