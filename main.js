// UI Modal Management
function openModal(modalId) {
    document.getElementById(modalId).classList.add('active');
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
}

function switchModal(closeId, openId) {
    closeModal(closeId);
    setTimeout(() => {
        openModal(openId);
    }, 300);
}

// Authentication Handlers
const registerForm = document.getElementById('registerForm');
if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const msgDiv = document.getElementById('registerMessage');
        msgDiv.className = 'message-box';
        msgDiv.innerHTML = 'Registering...';

        const data = {
            name: document.getElementById('regName').value,
            email: document.getElementById('regEmail').value,
            password: document.getElementById('regPassword').value,
            description: document.getElementById('regDescription').value,
            resume_url: document.getElementById('regResume').value
        };

        try {
            const res = await fetch('/api/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            const result = await res.json();

            if (res.ok) {
                msgDiv.className = 'message-box message-success';
                msgDiv.innerHTML = result.message;
                setTimeout(() => switchModal('registerModal', 'loginModal'), 1500);
            } else {
                msgDiv.className = 'message-box message-error';
                msgDiv.innerHTML = result.error;
            }
        } catch (error) {
            msgDiv.className = 'message-box message-error';
            msgDiv.innerHTML = 'Server error. Please try again.';
        }
    });
}

const loginForm = document.getElementById('loginForm');
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const msgDiv = document.getElementById('loginMessage');
        msgDiv.className = 'message-box';
        msgDiv.innerHTML = 'Logging in...';

        const data = {
            email: document.getElementById('loginEmail').value,
            password: document.getElementById('loginPassword').value
        };

        try {
            const res = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            const result = await res.json();

            if (res.ok) {
                localStorage.setItem('jobPortalToken', result.token);
                msgDiv.className = 'message-box message-success';
                msgDiv.innerHTML = result.message;
                setTimeout(() => window.location.href = '/dashboard', 1000);
            } else {
                msgDiv.className = 'message-box message-error';
                msgDiv.innerHTML = result.error;
            }
        } catch (error) {
            msgDiv.className = 'message-box message-error';
            msgDiv.innerHTML = 'Server error. Please try again.';
        }
    });
}

function logout() {
    localStorage.removeItem('jobPortalToken');
    window.location.href = '/';
}

// Dashboard Functions
async function fetchWithAuth(url, options = {}) {
    const token = localStorage.getItem('jobPortalToken');
    if (!token) {
        logout();
        throw new Error('Not authenticated');
    }

    const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        ...options.headers
    };

    const response = await fetch(url, { ...options, headers });
    
    if (response.status === 401 || response.status === 403) {
        logout();
        throw new Error('Session expired');
    }
    
    return response;
}

async function loadProfile() {
    try {
        const res = await fetchWithAuth('/api/user/profile');
        if (res.ok) {
            const user = await res.json();
            
            document.getElementById('profileName').textContent = user.name;
            document.getElementById('profileEmail').textContent = user.email;
            document.getElementById('profileAppliedCount').textContent = user.applied_count;
            document.getElementById('profileDesc').textContent = user.description || 'No description provided.';
            
            // Render applications
            const appsContainer = document.getElementById('applicationsList');
            if (user.applications && user.applications.length > 0) {
                appsContainer.innerHTML = '';
                user.applications.forEach(app => {
                    const date = new Date(app.applied_at).toLocaleDateString();
                    appsContainer.innerHTML += `
                        <div class="app-item">
                            <div class="app-job-title">${app.title}</div>
                            <div class="app-company"><i class="fas fa-building"></i> ${app.company}</div>
                            <div style="display: flex; justify-content: space-between; align-items: center;">
                                <div class="app-status">${app.status}</div>
                                <div style="font-size: 0.75rem; color: var(--text-muted); margin-top: 8px;">${date}</div>
                            </div>
                        </div>
                    `;
                });
            } else {
                appsContainer.innerHTML = '<div class="text-muted" style="font-size: 0.9rem; text-align: center; padding: 20px;">No applications yet. Start applying!</div>';
            }
        }
    } catch (error) {
        console.error('Error loading profile:', error);
    }
}

async function loadJobs() {
    try {
        const res = await fetch('/api/jobs');
        if (res.ok) {
            const jobs = await res.json();
            const loader = document.getElementById('jobsLoader');
            const jobsList = document.getElementById('jobsList');
            
            if (loader) loader.style.display = 'none';
            jobsList.innerHTML = '';

            jobs.forEach(job => {
                jobsList.innerHTML += `
                    <div class="job-card glass">
                        <div class="job-info">
                            <h3 class="job-title">${job.title}</h3>
                            <div class="job-company">${job.company}</div>
                            <div class="job-meta">
                                <span><i class="fas fa-map-marker-alt"></i> ${job.location}</span>
                            </div>
                            <div class="job-desc">${job.description}</div>
                            <div class="job-meta" style="margin-top: 10px;">
                                <span><i class="fas fa-check-circle"></i> Requirements: ${job.requirements}</span>
                            </div>
                            <div class="job-actions">
                                <button class="btn btn-primary" onclick="applyForJob(${job.id}, this)">
                                    Apply Now <i class="fas fa-paper-plane"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                `;
            });
        }
    } catch (error) {
        console.error('Error loading jobs:', error);
        document.getElementById('jobsLoader').style.display = 'none';
        document.getElementById('jobsList').innerHTML = '<div class="message-box message-error">Failed to load jobs.</div>';
    }
}

async function applyForJob(jobId, btnElement) {
    const originalText = btnElement.innerHTML;
    btnElement.innerHTML = 'Applying...';
    btnElement.disabled = true;

    try {
        const res = await fetchWithAuth('/api/jobs/apply', {
            method: 'POST',
            body: JSON.stringify({ job_id: jobId })
        });
        
        const result = await res.json();

        if (res.ok) {
            btnElement.innerHTML = 'Applied <i class="fas fa-check"></i>';
            btnElement.classList.remove('btn-primary');
            btnElement.classList.add('btn-outline');
            btnElement.style.color = 'var(--success)';
            btnElement.style.borderColor = 'var(--success)';
            
            // Reload profile to update stats and list
            loadProfile();
        } else {
            alert(result.error);
            btnElement.innerHTML = originalText;
            btnElement.disabled = false;
        }
    } catch (error) {
        console.error('Error applying:', error);
        alert('An error occurred. Please try again.');
        btnElement.innerHTML = originalText;
        btnElement.disabled = false;
    }
}
