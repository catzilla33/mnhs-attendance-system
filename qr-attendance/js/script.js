// --- CONFIGURATION ---
const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxhIfwpLkK2raNveh8n_ll-nEjWj5Oh9pNgd60_kO-PyITg4U3sQe7AWHCkD_lifOpS/exec"; 

// --- 1. REGISTRATION LOGIC ---
function generateQR() {
    let id = document.getElementById("studentID").value.trim();
    let name = document.getElementById("studentName").value.trim();
    let qrContainer = document.getElementById("qrcode");
    let displayDiv = document.getElementById("qrcode-container");

    if (!id || !name) {
        alert("Please enter both ID and Name.");
        return;
    }

    // Save Student to LocalStorage
    let students = JSON.parse(localStorage.getItem("students") || "{}");
    students[id] = name;
    localStorage.setItem("students", JSON.stringify(students));

    // Generate QR
    qrContainer.innerHTML = ""; // Clear previous
    new QRCode(qrContainer, {
        text: id,
        width: 128,
        height: 128
    });
    
    document.getElementById("qr-name-display").innerText = `${name} (${id})`;
    displayDiv.style.display = "block";
    alert("Student Registered Successfully!");
}

// --- 2. SCANNING LOGIC ---
function onScanSuccess(decodedText) {
    // Pause scanning immediately so we don't scan the same code twice
    html5QrcodeScanner.pause();
    
    let id = decodedText;
    let type = document.getElementById("attendanceType").value;
    let students = JSON.parse(localStorage.getItem("students") || "{}");
    let resultDiv = document.getElementById("scanResult");

    if (students[id]) {
        let name = students[id];
        let now = new Date();
        let dateStr = now.toLocaleDateString();
        let timeStr = now.toLocaleTimeString();

        // 1. Show processing status
        resultDiv.className = "alert alert-success mt-3";
        resultDiv.innerHTML = `<strong>Saving...</strong> ${name} - ${type}`;
        resultDiv.style.display = "block";

        // 2. Send to Google Sheets
        let data = {
            id: id,
            name: name,
            type: type,
            date: dateStr,
            time: timeStr
        };

        fetch(GOOGLE_SCRIPT_URL, {
            method: "POST",
            mode: "no-cors",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(data)
        }).then(() => {
            // Update UI
            resultDiv.innerHTML = `<strong>Saved!</strong> ${name} marked as <strong>${type}</strong>`;
            
            // Save locally as backup
            let logs = JSON.parse(localStorage.getItem("attendanceLogs") || "[]");
            logs.push(data);
            localStorage.setItem("attendanceLogs", JSON.stringify(logs));
            loadAttendance();

            // SweetAlert Popup
            Swal.fire({
                title: 'Successful!',
                text: `${name} - ${type}`,
                icon: 'success',
                timer: 2000,
                showConfirmButton: false,
                background: '#e0ffe0',
                color: '#155724'
            }).then(() => {
                // Resume camera after popup closes
                html5QrcodeScanner.resume();
                loadAttendance();
            });
            
            // Fallback resume (in case sweetalert isn't used or fails)
            setTimeout(() => {
                resultDiv.style.display = "none";
                // html5QrcodeScanner.resume(); // Handled by Swal above
            }, 3000);

        }).catch(error => {
            resultDiv.className = "alert alert-warning mt-3";
            resultDiv.innerHTML = "Saved locally, but failed to upload. Check internet.";
            console.error("Error:", error);
        });

    } else {
        // ID not found
        resultDiv.className = "alert alert-danger mt-3";
        resultDiv.innerHTML = `<strong>Error!</strong> Student ID ${id} not found.`;
        resultDiv.style.display = "block";
        
        setTimeout(() => {
            resultDiv.style.display = "none";
            html5QrcodeScanner.resume();
        }, 3000);
    }
}

// Initialize Scanner
let html5QrcodeScanner = new Html5QrcodeScanner(
    "reader", 
    { fps: 10, qrbox: 500 }
);
html5QrcodeScanner.render(onScanSuccess);

// --- 3. VIEW LOGS LOGIC ---
function loadAttendance() {
    let logs = JSON.parse(localStorage.getItem("attendanceLogs") || "[]");
    let tableBody = document.getElementById("attendanceTable");
    tableBody.innerHTML = "";

    // Sort logs by newest first
    logs.reverse().forEach(log => {
        let row = `<tr>
            <td>${log.id}</td>
            <td>${log.name}</td>
            <td><span class="badge bg-info text-dark">${log.type}</span></td>
            <td>${log.time}</td>
            <td>${log.date}</td>
        </tr>`;
        tableBody.innerHTML += row;
    });
}

function clearData() {
    if(confirm("Are you sure? This deletes all students and logs.")) {
        localStorage.removeItem("students");
        localStorage.removeItem("attendanceLogs");
        location.reload();
    }
}

// Load logs on page load
loadAttendance();