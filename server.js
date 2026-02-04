const express = require('express');
const fs = require('fs');
const path = require('path'); // ต้องใช้ตัวนี้ช่วยระบุพิกัดไฟล์
const multer = require('multer');

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

if (!fs.existsSync('./uploads')) fs.mkdirSync('./uploads');

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'uploads/'),
    filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage: storage });

const users = [
    { username: 'admin', password: '123', role: 'editor' },
    { username: 'bridge', password: '1233', role: 'viewer' }
];

let fileSlots = Array(6).fill(null);

const checkPermission = (username) => {
    const user = users.find(u => u.username === username);
    return user && user.role === 'editor';
};

// --- จุดที่แก้ไข: ระบบบันทึก Log ให้ชัวร์ขึ้น ---
const writeLog = (username) => {
    const timestamp = new Date().toLocaleString('th-TH');
    const logMessage = `User: ${username} | Login: ${timestamp}\n`;
    
    // ใช้ path.join เพื่อให้มั่นใจว่าไฟล์ logs.txt อยู่ในโฟลเดอร์เดียวกับ server.js เสมอ
    const logPath = path.join(__dirname, 'logs.txt');

    fs.appendFile(logPath, logMessage, (err) => {
        if (err) {
            console.error("❌ บันทึก Log ไม่สำเร็จ:", err);
        } else {
            console.log(`✅ บันทึก Log แล้ว: ${username} เวลา ${timestamp}`);
        }
    });
};

const descFile = 'description.txt';
const defaultDesc = `<h3>📝 หัวข้อโปรเจกต์</h3><p>รายละเอียด...</p>`;

// --- Routes ---

app.post('/login', (req, res) => {
    const { username, password } = req.body;
    const user = users.find(u => u.username === username && u.password === password);
    
    if (user) {
        writeLog(user.username); // เรียกใช้ฟังก์ชันบันทึก
        res.json({ success: true, username: user.username, role: user.role });
    } else {
        res.status(401).json({ success: false, message: 'รหัสผ่านผิดพลาด' });
    }
});

app.get('/files', (req, res) => res.json(fileSlots));

app.post('/upload', upload.single('myFile'), (req, res) => {
    // Log ดูค่าที่รับมา เพื่อแก้ปัญหา undefined
    console.log("Upload Data:", req.body);

    const slotIndex = parseInt(req.body.slotIndex);
    const { username, description } = req.body;

    if (!checkPermission(username)) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.json({ success: false, message: '🔒 คุณไม่มีสิทธิ์เพิ่มไฟล์' });
    }

    if (req.file) {
        // ถ้า description เป็น undefined หรือ "undefined" ให้ใช้ชื่อไฟล์
        let finalDesc = description;
        if (!finalDesc || finalDesc === "undefined") {
            finalDesc = req.file.originalname;
        }

        fileSlots[slotIndex] = {
            filename: req.file.filename,
            originalName: req.file.originalname,
            description: finalDesc,
            path: '/uploads/' + req.file.filename,
            type: req.file.mimetype
        };
        res.json({ success: true });
    } else res.status(400).json({ success: false });
});

app.post('/delete', (req, res) => {
    const { slotIndex, username } = req.body;
    if (!checkPermission(username)) return res.json({ success: false, message: '🔒 ไม่มีสิทธิ์ลบไฟล์' });
    
    const fileData = fileSlots[slotIndex];
    if (fileData) {
        try {
            const filePath = path.join(__dirname, 'uploads', fileData.filename);
            if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        } catch (e) {}
        fileSlots[slotIndex] = null;
        res.json({ success: true });
    } else res.json({ success: false });
});

app.get('/description', (req, res) => {
    if (!fs.existsSync(descFile)) fs.writeFileSync(descFile, defaultDesc);
    const content = fs.readFileSync(descFile, 'utf-8');
    res.json({ content });
});

app.post('/edit-description', (req, res) => {
    const { content, username } = req.body;
    const finalContent = content === undefined ? "" : content;
    if (!checkPermission(username)) return res.json({ success: false, message: '🔒 ไม่มีสิทธิ์แก้ไขเนื้อหา' });

    try {
        fs.writeFileSync(descFile, finalContent);
        res.json({ success: true });
    } catch (err) { res.status(500).json({ success: false }); }
});

app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));