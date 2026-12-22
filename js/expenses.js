// ==================================
// Create Expense
// ==================================

async function createExpense(expenseData) {
    try {
        const result = await apiRequest(
            "/expenses",
            "POST",
            expenseData
        );

        console.log("Expense saved:", result);

        return result;

    } catch (error) {
        console.error("Error saving expense:", error.message);
        throw error;
    }
}


// ==================================
// Get All Expenses
// ==================================

async function getExpenses() {
    try {
        const result = await apiRequest("/expenses", "GET");

        return Array.isArray(result)
            ? result
            : result.data;

    } catch (error) {
        console.error("Error loading expenses:", error.message);
        throw error;
    }
}


// ==================================
// Update Expense
// ==================================

async function updateExpense(id, expenseData) {
    return await apiRequest(
        `/expenses/${id}`,
        "PUT",
        expenseData
    );
}


// ==================================
// Delete Expense
// ==================================

async function deleteExpense(id) {
    return await apiRequest(
        `/expenses/${id}`,
        "DELETE"
    );
}
// ==================================
// Display Expenses
// ==================================

async function displayExpenses() {

    const tbody = document.getElementById("expenseTableBody");

    if (!tbody) return;

    try {

        const expenses = await getExpenses();

        tbody.replaceChildren();

        if (!expenses || expenses.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5">No expenses found.</td>
                </tr>
            `;
            return;
        }

        expenses.forEach(expense => {

            const row = document.createElement("tr");

            const dateCell = document.createElement("td");
            dateCell.textContent = expense.expense_date;

            const descriptionCell = document.createElement("td");
            descriptionCell.textContent = expense.description || "";

            const categoryCell = document.createElement("td");
            categoryCell.textContent =
                expense.category?.name || "Uncategorized";

            const amountCell = document.createElement("td");
            amountCell.textContent = Number(expense.amount).toFixed(2);

            const actionCell = document.createElement("td");

            const deleteButton = document.createElement("button");
            deleteButton.textContent = "Delete";
            deleteButton.className = "btn btn-sm btn-danger";

            deleteButton.addEventListener("click", async () => {

                if (!confirm("Delete this expense?")) return;

                try {
                    await deleteExpense(expense.id);
                    await displayExpenses();
                } catch (error) {
                    alert(error.message);
                }

            });

            actionCell.appendChild(deleteButton);

            row.append(
                dateCell,
                descriptionCell,
                categoryCell,
                amountCell,
                actionCell
            );

            tbody.appendChild(row);

        });

    } catch (error) {

        console.error("Unable to display expenses:", error.message);

        tbody.textContent = "Unable to load expenses.";

    }
}