// API utility for making HTTP requests with authentication
const api = {
    baseURL: window.location.origin + '/api',
    
    // Get authentication token
    getToken: () => {
        return localStorage.getItem('token');
    },

    // Set authentication headers
    getHeaders: () => {
        const token = api.getToken();
        const headers = {
            'Content-Type': 'application/json'
        };
        
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }
        
        return headers;
    },

    // Handle API responses
    handleResponse: async (response) => {
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.message || `HTTP ${response.status}: ${response.statusText}`);
        }
        
        return response.json();
    },

    // GET request
    get: async (endpoint) => {
        try {
            const response = await fetch(`${api.baseURL}${endpoint}`, {
                method: 'GET',
                headers: api.getHeaders()
            });
            
            return { data: await api.handleResponse(response) };
        } catch (error) {
            console.error('API GET Error:', error);
            throw error;
        }
    },

    // POST request
    post: async (endpoint, data = {}) => {
        try {
            const response = await fetch(`${api.baseURL}${endpoint}`, {
                method: 'POST',
                headers: api.getHeaders(),
                body: JSON.stringify(data)
            });
            
            return { data: await api.handleResponse(response) };
        } catch (error) {
            console.error('API POST Error:', error);
            throw error;
        }
    },

    // PUT request
    put: async (endpoint, data = {}) => {
        try {
            const response = await fetch(`${api.baseURL}${endpoint}`, {
                method: 'PUT',
                headers: api.getHeaders(),
                body: JSON.stringify(data)
            });
            
            return { data: await api.handleResponse(response) };
        } catch (error) {
            console.error('API PUT Error:', error);
            throw error;
        }
    },

    // DELETE request
    delete: async (endpoint) => {
        try {
            const response = await fetch(`${api.baseURL}${endpoint}`, {
                method: 'DELETE',
                headers: api.getHeaders()
            });
            
            return { data: await api.handleResponse(response) };
        } catch (error) {
            console.error('API DELETE Error:', error);
            throw error;
        }
    },

    // POST request with FormData (for file uploads)
    postFormData: async (endpoint, formData) => {
        try {
            const token = api.getToken();
            const headers = {};
            
            if (token) {
                headers['Authorization'] = `Bearer ${token}`;
            }
            
            const response = await fetch(`${api.baseURL}${endpoint}`, {
                method: 'POST',
                headers,
                body: formData
            });
            
            return { data: await api.handleResponse(response) };
        } catch (error) {
            console.error('API FormData POST Error:', error);
            throw error;
        }
    },

    // Handle authentication errors
    handleAuthError: (error) => {
        if (error.message.includes('401') || error.message.includes('403') || 
            error.message.includes('Invalid token') || error.message.includes('Access token required')) {
            localStorage.removeItem('token');
            window.location.reload();
        }
    }
};

// Axios-like interface for compatibility
window.axios = {
    get: api.get,
    post: api.post,
    put: api.put,
    delete: api.delete
};
