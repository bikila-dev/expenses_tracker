// ==========================
// User Registration
// ==========================

async function registerUser(data) {
    try {
        const result = await apiRequest(
            "/register",
            "POST",
            data
        );

        if (result.token) {
            sessionStorage.setItem("token", result.token);
        }

        return result;

    } catch (error) {
        console.error("Registration failed:", error.message);
        throw error;
    }
}


// ==========================
// User Login
// ==========================

async function loginUser(email, password) {
    try {
        const result = await apiRequest(
            "/login",
            "POST",
            {
                email: email,
                password: password
            }
        );

        if (!result.token) {
            throw new Error("Authentication token missing");
        }

        sessionStorage.setItem("token", result.token);

        return result;

    } catch (error) {
        console.error("Login failed:", error.message);
        throw error;
    }
}


// ==========================
// Get Authenticated User
// ==========================

async function getCurrentUser() {
    return await apiRequest("/user", "GET");
}


// ==========================
// User Logout
// ==========================

async function logoutUser() {
    try {
        await apiRequest("/logout", "POST");

    } catch (error) {
        console.error("Logout request failed:", error.message);

    } finally {
        sessionStorage.removeItem("token");
        window.location.href = "index.html";
    }
}


// ==========================
// Check Authentication
// ==========================

function isAuthenticated() {
    return sessionStorage.getItem("token") !== null;
}

document.addEventListener("DOMContentLoaded", () => {

    const loginForm = document.getElementById("loginForm");

    if (!loginForm) return;

    loginForm.addEventListener("submit", async function(e) {

        e.preventDefault();

        const email = document.getElementById("email").value;
        const password = document.getElementById("password").value;

        const message = document.getElementById("loginMessage");

        message.textContent = "Logging in...";

        try {

            const result = await loginUser(email, password);

            message.textContent = "Login successful!";

            console.log("Authenticated user:", result.user);

            // Redirect after successful login
            window.location.href = "expenses.html";

        } catch (error) {

            message.textContent = error.message;

        }

    });

});

async function checkAuthentication() {
    try {
        const response = await getCurrentUser();

        // Support either a direct user response or { user: ... }
        const user = response.user || response;

        // Display user information
        const nameElement = document.getElementById("userName");
        const emailElement = document.getElementById("userEmail");

        if (nameElement) {
            nameElement.textContent = user.name;
        }

        if (emailElement) {
            emailElement.textContent = user.email;
        }

        return true;

    } catch (error) {

        if (error.status === 401) {
            sessionStorage.removeItem("token");
            window.location.href = "index.html";
            return false;
        }

        console.error("Authentication check failed:", error.message);
        return false;
    }
}