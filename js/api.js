const API_URL = "https://jubilant-yodel-pqvppgpjvv4hrrxp-8000.app.github.dev/";

async function apiRequest(endpoint, method = "GET", data = null) {

    const token = localStorage.getItem("token");

    const headers = {
        "Accept": "application/json",
        "Content-Type": "application/json"
    };

    if (token) {
        headers["Authorization"] = `Bearer ${token}`;
    }

    const options = {
        method: method,
        headers: headers
    };

    if (data !== null) {
        options.body = JSON.stringify(data);
    }

    const response = await fetch(
        `${API_URL}${endpoint}`,
        options
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(
            result.message || "API request failed"
        );
    }

    return result;
}