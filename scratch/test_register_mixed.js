const http = require('http');

const data = JSON.stringify({
    name: "John Doe",
    first_name: "",
    last_name: "",
    email: "testrider123@example.com",
    password: "Password123!",
    otp_code: "123456",
    contact_number: "09123456789"
});

const options = {
    hostname: 'localhost',
    port: 80,
    path: '/api/auth/register',
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Content-Length': data.length
    }
};

const req = http.request(options, (res) => {
    let body = '';
    res.on('data', d => body += d);
    res.on('end', () => {
        console.log(`Status: ${res.statusCode}`);
        console.log(`Body: ${body}`);
    });
});

req.on('error', (e) => {
    console.error(`Problem with request: ${e.message}`);
});

req.write(data);
req.end();
