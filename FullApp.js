const readline = require("readline");
const fs = require("fs");
const path = require("path");

const DATA_FILE = path.join(__dirname, "books.json");

class SystemConfiguration {
    constructor(maxBooksPerUser, maxLoanDays, finePerDay) {
        this.maxBooksPerUser = maxBooksPerUser;
        this.maxLoanDays = maxLoanDays;
        this.finePerDay = finePerDay;
    }
}

class User {
    constructor(name) {
        this.name = name;
        this.loans = [];
        this.fine = 0;
    }

    totalLoanedBooks() {
        return this.loans.reduce((sum, b) => sum + b.quantity, 0);
    }

    canLoan(config) {
        return this.totalLoanedBooks() < config.maxBooksPerUser;
    }

    addLoan(title, quantity) {
        const existing = this.loans.find(b => b.title.toLowerCase() === title.toLowerCase());
        if (existing) {
            existing.quantity += quantity;
        } else {
            this.loans.push({ title, quantity, loanDate: new Date().toISOString().split("T")[0] });
        }
    }

    returnLoan(title, quantity, config) {
        const existing = this.loans.find(b => b.title.toLowerCase() === title.toLowerCase());
        if (!existing) return false;

        const today = new Date();
        const loanDateParts = existing.loanDate.split("-");
        const loanDate = new Date(loanDateParts[0], loanDateParts[1]-1, loanDateParts[2]);
        const diffDays = Math.floor((today - loanDate) / (1000 * 60 * 60 * 24));
        if (diffDays > config.maxLoanDays) {
            const overdueDays = diffDays - config.maxLoanDays;
            const extraFine = overdueDays * config.finePerDay * quantity;
            this.fine += extraFine;
            console.log(`Overdue fine for "${title}": $${extraFine}`);
        }

        if (existing.quantity > quantity) {
            existing.quantity -= quantity;
        } else {
            this.loans = this.loans.filter(b => b.title.toLowerCase() !== title.toLowerCase());
        }
        return true;
    }
}

function loadData() {
    if (!fs.existsSync(DATA_FILE)) {
        return { books: [], user: new User("Aharon") };
    }
    const data = JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
    const user = Object.assign(new User(), data.user);
    return { books: data.books, user };
}

function saveData(books, user) {
    fs.writeFileSync(DATA_FILE, JSON.stringify({ books, user }, null, 2), "utf-8");
}

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

const config = new SystemConfiguration(2, 14, 5);
let { books, user } = loadData();

function menu() {
    console.log("\nChoose an option:");
    console.log("1. Search for book");
    console.log("2. Loan a book");
    console.log("3. Return a book");
    console.log("4. Exit");
    rl.question("Enter your choice: ", choice => {
        switch (choice) {
            case "1": searchBook(); break;
            case "2": loanBook(); break;
            case "3": returnBook(); break;
            case "4": rl.close(); break;
            default:
                console.log("Invalid choice. Try again.");
                menu();
        }
    });
}

function showUserStatus() {
    console.log(`\n User Status`);
    console.log(`Name: ${user.name}`);
    console.log(`Books borrowed: ${user.totalLoanedBooks()}/${config.maxBooksPerUser}`);
    if (user.loans.length > 0) {
        console.log("Borrowed books:");
        user.loans.forEach(b => console.log(` - ${b.title} (Quantity: ${b.quantity}, Loan date: ${b.loanDate})`));
    }
    if (user.fine > 0) {
        console.log(`Total fine due: $${user.fine}`);
    } else {
        console.log("No fines");
    }
    if (!user.canLoan(config)) {
        console.log("Cannot loan more books until some are returned");
    }
    console.log("\n");
}

function searchBook() {
    rl.question("Enter book title to search: ", title => {
        const found = books.find(b => b.title.toLowerCase() === title.toLowerCase());
        if (found) {
            console.log(`${found.title} exists - Available: ${found.availableCopies}/${found.totalCopies}`);
        } else {
            console.log("NOT FOUND");
        }
        menu();
    });
}

function loanBook() {
    rl.question("Enter book title to loan: ", title => {
        const book = books.find(b => b.title.toLowerCase() === title.toLowerCase());
        if (!book) {
            console.log("NOT FOUND");
        } else if (book.availableCopies <= 0) {
            console.log(`Sorry, all copies of "${book.title}" are already loaned`);
        } else if (!user.canLoan(config)) {
            console.log(`You have reached the maximum number of borrowed books (${config.maxBooksPerUser})`);
        } else {
            book.availableCopies--;
            user.addLoan(book.title, 1);
            console.log(`You have successfully loaned "${book.title}"`);
            console.log(`Current status of "${book.title}": ${book.availableCopies}/${book.totalCopies} available`);
            saveData(books, user);
        }
        showUserStatus();
        menu();
    });
}

function returnBook() {
    rl.question("Enter book title to return: ", title => {
        const book = books.find(b => b.title.toLowerCase() === title.toLowerCase());
        if (!book) {
            console.log("NOT FOUND");
        } else {
            const success = user.returnLoan(book.title, 1, config);
            if (!success) {
                console.log(`You haven't borrowed "${book.title}"`);
            } else {
                book.availableCopies++;
                console.log(`You have successfully returned "${book.title}"`);
                console.log(`Current status of "${book.title}": ${book.availableCopies}/${book.totalCopies} available`);
                saveData(books, user);
            }
        }
        showUserStatus();
        menu();
    });
}

menu();
