let currentSlot = null;
let currentUser = null;
let currentRole = null;

async function login() {
    const usernameIn = document.getElementById('username').value;
    const passwordIn = document.getElementById('password').value;

    try {
        const response = await fetch('/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: usernameIn, password: passwordIn })
        });
        const data = await response.json();
        
        if (data.success) {
            currentUser = data.username;
            currentRole = data.role;
            document.getElementById('login-container').style.display = 'none';
            document.getElementById('dashboard-container').style.display = 'block';
            document.getElementById('user-display').innerText = `${data.username} (${data.role})`;
            loadFiles();
            loadDescription();
        } else {
            document.getElementById('error-msg').innerText = data.message;
        }
    } catch (e) { console.error(e); }
}

function logout() { location.reload(); }

async function loadFiles() {
    try {
        const res = await fetch('/files');
        const files = await res.json();
        const grid = document.getElementById('file-grid');
        grid.innerHTML = '';
        
        files.forEach((file, index) => {
            const slot = document.createElement('div');
            slot.className = 'slot';
            
            if (file) {
                let content = file.type.startsWith('image/') 
                    ? `<img src="${file.path}" class="preview">` 
                    : `<div style="font-size:3rem">📄</div>`;
                
                let deleteBtn = currentRole === 'editor' 
                    ? `<button class="delete-btn" onclick="deleteFile(event, ${index})">✕</button>` 
                    : '';
                
                // ตรวจสอบว่ามี description ไหม ถ้าไม่มีให้ใช้ชื่อไฟล์
                const descText = (file.description && file.description !== "undefined") ? file.description : file.originalName;

                slot.innerHTML = `
                    ${content}
                    ${deleteBtn}
                    <div style="position:absolute; bottom:0; background:rgba(255,215,0,0.9); color:black; width:100%; text-align:center; font-size:14px; padding:8px 5px; font-weight:bold; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                        ${descText}
                    </div>`;
                slot.onclick = () => window.open(file.path, '_blank');
            } else {
                slot.innerHTML = `<div class="empty-text">+</div>`;
                if (currentRole === 'editor') {
                    slot.onclick = () => { currentSlot = index; document.getElementById('fileInput').click(); };
                    slot.style.cursor = 'pointer';
                } else {
                    slot.onclick = () => alert('🔒 เฉพาะ Admin เท่านั้นที่เพิ่มไฟล์ได้');
                    slot.style.cursor = 'not-allowed'; slot.style.opacity = '0.3';
                }
            }
            grid.appendChild(slot);
        });
    } catch (e) { console.error(e); }
}

document.getElementById('fileInput').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    let userDesc = prompt("ตั้งชื่อรูปภาพ / คำบรรยาย:");
    if (userDesc === null) { e.target.value = ''; return; } // กด Cancel
    if (!userDesc || userDesc.trim() === "") userDesc = file.name; // ถ้าไม่พิมพ์ ใช้ชื่อไฟล์

    const formData = new FormData();
    // --- จุดที่แก้: ต้องส่งข้อความ (Description) ก่อนส่งไฟล์! ---
    formData.append('slotIndex', currentSlot);
    formData.append('username', currentUser);
    formData.append('description', userDesc); 
    // --- เอาไฟล์ไว้สุดท้ายเสมอ ---
    formData.append('myFile', file); 

    try {
        const res = await fetch('/upload', { method: 'POST', body: formData });
        const result = await res.json();
        if(!result.success) alert(result.message);
        loadFiles();
    } catch (e) { console.error(e); }
    
    e.target.value = '';
};

async function deleteFile(e, index) {
    e.stopPropagation();
    if(!confirm('ลบไฟล์?')) return;
    await fetch('/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slotIndex: index, username: currentUser })
    });
    loadFiles();
}

async function loadDescription() {
    const res = await fetch('/description');
    const data = await res.json();
    document.getElementById('desc-content').innerHTML = data.content;
    if (currentRole === 'editor') document.getElementById('admin-controls').style.display = 'block';
}

function enableEdit() {
    const currentHTML = document.getElementById('desc-content').innerHTML;
    document.getElementById('desc-input').value = currentHTML.trim();
    document.getElementById('desc-content').style.display = 'none';
    document.getElementById('admin-controls').style.display = 'none';
    document.getElementById('editor-area').style.display = 'block';
}

async function saveDescription() {
    const newContent = document.getElementById('desc-input').value;
    await fetch('/edit-description', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: newContent, username: currentUser })
    });
    cancelEdit();
    loadDescription();
}

function cancelEdit() {
    document.getElementById('editor-area').style.display = 'none';
    document.getElementById('desc-content').style.display = 'block';
    document.getElementById('admin-controls').style.display = 'block';
}

document.addEventListener('contextmenu', event => event.preventDefault());
document.addEventListener('keyup', (e) => {
    if (e.key === 'PrintScreen') {
        document.body.style.display = 'none';
        alert('⚠️ ห้ามแคปหน้าจอ');
        setTimeout(() => document.body.style.display = 'block', 500);
    }
});
document.addEventListener("visibilitychange", () => {
    document.getElementById('security-overlay').style.visibility = document.hidden ? 'visible' : 'hidden';
});

// ... (ส่วน Login เหมือนเดิม) ...

function renderGrid(files) {
    const grid = document.getElementById('file-grid');
    grid.innerHTML = '';
    
    files.forEach((file, index) => {
        const slot = document.createElement('div');
        slot.className = 'slot';
        
        if (file) {
            // เช็คว่าเป็นรูปหรือไม่
            let imageContent = '';
            
            if (file.type.startsWith('image/')) {
                // --- จุดที่แก้: ใช้ Background Image + แผ่นใส ---
                // ใส่รูปเป็นพื้นหลัง
                imageContent = `<div class="slot-image-bg" style="background-image: url('${file.path}');"></div>`;
                // ใส่แผ่นใสทับ
                imageContent += `<div class="transparent-shield"></div>`;
            } else {
                imageContent = `<div style="font-size:3rem; z-index:1;">📄</div>`;
            }

            // ปุ่มลบ
            let deleteBtn = currentRole === 'editor' 
                ? `<button class="delete-btn" onclick="deleteFile(event, ${index})">✕</button>` 
                : '';

            // ตรวจสอบ description
            const descText = (file.description && file.description !== "undefined") ? file.description : file.originalName;

            slot.innerHTML = `
                ${imageContent}
                ${deleteBtn}
                <div class="desc-box">
                    ${descText}
                </div>`;
            
            // ยกเลิกการคลิกเปิดรูป (เพราะเราจะห้ามโหลด)
            // หรือถ้าอยากให้เปิดดูได้แต่ห้ามเซฟ ก็ใช้โค้ดเดิมได้ แต่แนะนำให้ปิดไปเลยเพื่อความปลอดภัย
            // slot.onclick = () => window.open(file.path, '_blank'); 

        } else {
            // ช่องว่าง
            slot.innerHTML = `<div class="empty-text">+</div>`;
            if (currentRole === 'editor') {
                slot.onclick = () => { currentSlot = index; document.getElementById('fileInput').click(); };
                slot.style.cursor = 'pointer';
            } else {
                slot.onclick = () => alert('🔒 เฉพาะ Admin เท่านั้นที่เพิ่มไฟล์ได้');
                slot.style.cursor = 'not-allowed'; slot.style.opacity = '0.3';
            }
        }
        grid.appendChild(slot);
    });
}

// ... (ส่วนอื่นๆ เหมือนเดิม) ...