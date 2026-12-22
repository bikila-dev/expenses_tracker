// ==================================
// Load Categories from Laravel API
// ==================================

async function loadCategories() {

    try {
        const response = await apiRequest("/categories");

        // Laravel Resource collections may return { data: [...] }
        const categories = Array.isArray(response)
            ? response
            : response.data;

        console.log("Categories:", categories);

        return categories;

    } catch (error) {

        console.error("Failed to load categories:", error.message);

        throw error;
    }
}