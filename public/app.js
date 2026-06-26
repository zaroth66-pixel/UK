let formData = {
  countryCode: '', phoneNumber: '', firstName: '', lastName: '', email: '', dob: '', nationality: '',
  passportNumber: '', passportExpiry: '', visaType: '', arrivalDate: '', departureDate: '',
  purposeOfVisit: '', photoBase64: '', passportBase64: '', supportingDocs: []
};
let currentApplication = null, currentFilter = 'all', confirmCallback = null;

function goToScreen(screenId) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(screenId).classList.add('active');
  window.scrollTo(0, 0);
}

function nextStep(step) {
  if (step === 1) {
    if (!document.getElementById('countryCode').value || !document.getElementById('phoneNumber').value) {
      alert('Please fill in all fields'); return;
    }
    formData.countryCode = document.getElementById('countryCode').value;
    formData.phoneNumber = document.getElementById('phoneNumber').value;
    goToScreen('step2');
  } else if (step === 2) {
    if (!document.getElementById('firstName').value || !document.getElementById('email').value) {
      alert('Please fill in all fields'); return;
    }
    formData.firstName = document.getElementById('firstName').value;
    formData.lastName = document.getElementById('lastName').value;
    formData.email = document.getElementById('email').value;
    formData.dob = document.getElementById('dob').value;
    formData.nationality = document.getElementById('nationality').value;
    formData.passportNumber = document.getElementById('passportNumber').value;
    formData.passportExpiry = document.getElementById('passportExpiry').value;
    goToScreen('step3');
  } else if (step === 3) {
    if (!document.getElementById('visaType').value) {
      alert('Please select a visa type'); return;
    }
    formData.visaType = document.getElementById('visaType').value;
    formData.arrivalDate = document.getElementById('arrivalDate').value;
    formData.departureDate = document.getElementById('departureDate').value;
    formData.purposeOfVisit = document.getElementById('purposeOfVisit').value;
    goToScreen('step4');
  } else if (step === 4) {
    if (!formData.photoBase64 || !formData.passportBase64) {
      alert('Please upload both documents'); return;
    }
    goToScreen('step5');
  } else if (step === 5) {
    formData.supportingDocs = Array.from(document.querySelectorAll('.checkbox-item input:checked')).map(c => c.value);
    populateReview();
    goToScreen('step6');
  }
}

function handlePhotoUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    formData.photoBase64 = e.target.result;
    document.getElementById('photoPreview').innerHTML = `
      <div class="image-preview">
        <img src="${e.target.result}" alt="Photo">
        <button class="image-remove" onclick="removePhoto()">✕</button>
      </div>
    `;
  };
  reader.readAsDataURL(file);
}

function handlePassportUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    formData.passportBase64 = e.target.result;
    document.getElementById('passportPreview').innerHTML = `
      <div class="image-preview">
        <img src="${e.target.result}" alt="Passport">
        <button class="image-remove" onclick="removePassport()">✕</button>
      </div>
    `;
  };
  reader.readAsDataURL(file);
}

function removePhoto() {
  formData.photoBase64 = '';
  document.getElementById('photoPreview').innerHTML = '';
  document.getElementById('photoInput').value = '';
}

function removePassport() {
  formData.passportBase64 = '';
  document.getElementById('passportPreview').innerHTML = '';
  document.getElementById('passportInput').value = '';
}

function populateReview() {
  document.getElementById('reviewWhatsApp').textContent = formData.countryCode + formData.phoneNumber;
  document.getElementById('reviewName').textContent = formData.firstName + ' ' + formData.lastName;
  document.getElementById('reviewEmail').textContent = formData.email;
  document.getElementById('reviewDob').textContent = formData.dob;
  document.getElementById('reviewNationality').textContent = formData.nationality;
  document.getElementById('reviewPassport').textContent = formData.passportNumber + ' (Expires: ' + formData.passportExpiry + ')';
  document.getElementById('reviewVisaType').textContent = document.querySelector(`#visaType option[value="${formData.visaType}"]`).textContent;
  document.getElementById('reviewArrival').textContent = formData.arrivalDate;
  document.getElementById('reviewDeparture').textContent = formData.departureDate;
  const imagesHtml = `
    ${formData.photoBase64 ? `<div class="review-image" onclick="showImageModal('${formData.photoBase64}')"><img src="${formData.photoBase64}" alt="Photo"></div>` : ''}
    ${formData.passportBase64 ? `<div class="review-image" onclick="showImageModal('${formData.passportBase64}')"><img src="${formData.passportBase64}" alt="Passport"></div>` : ''}
  `;
  document.getElementById('reviewImages').innerHTML = imagesHtml;
}

async function submitApplication() {
  const payload = { ...formData, whatsapp: formData.countryCode + formData.phoneNumber };
  try {
    const res = await fetch('/api/applications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data.ok) {
      document.getElementById('successReference').textContent = data.application.id;
      goToScreen('successScreen');
      formData = {
        countryCode: '', phoneNumber: '', firstName: '', lastName: '', email: '', dob: '', nationality: '',
        passportNumber: '', passportExpiry: '', visaType: '', arrivalDate: '', departureDate: '',
        purposeOfVisit: '', photoBase64: '', passportBase64: '', supportingDocs: []
      };
    } else {
      alert('Error: ' + data.error);
    }
  } catch (err) {
    alert('Error submitting application: ' + err.message);
  }
}

function adminLogin() {
  const password = document.getElementById('adminPassword').value;
  if (password === 'admin123') {
    loadAdminDashboard();
    goToScreen('adminDashboard');
  } else {
    alert('Invalid password');
  }
}

function adminLogout() {
  goToScreen('homeScreen');
  document.getElementById('adminPassword').value = '';
}

async function loadAdminDashboard() {
  try {
    const res = await fetch('/api/applications?all=true');
    const apps = await res.json();
    const stats = {
      total: apps.length,
      pending: apps.filter(a => a.status === 'pending').length,
      approved: apps.filter(a => a.status === 'approved').length,
      rejected: apps.filter(a => a.status === 'rejected').length
    };
    document.getElementById('statTotal').textContent = stats.total;
    document.getElementById('statPending').textContent = stats.pending;
    document.getElementById('statApproved').textContent = stats.approved;
    document.getElementById('statRejected').textContent = stats.rejected;
    filterApplications('all');
  } catch (err) {
    console.error('Error loading dashboard:', err);
  }
}

async function filterApplications(status) {
  currentFilter = status;
  document.querySelectorAll('.filter-tabs button').forEach(b => b.classList.remove('active'));
  event.target.classList.add('active');
  try {
    const res = await fetch('/api/applications?all=true');
    const apps = await res.json();
    const filtered = status === 'all' ? apps : apps.filter(a => a.status === status);
    const html = filtered.map(app => `
      <div class="app-card" onclick="viewApplication('${app.id}')">
        <div class="app-card-photo">
          ${app.photoBase64 ? `<img src="${app.photoBase64}" alt="Photo">` : '<div style="background: #e5e7eb; width: 100%; height: 100%;"></div>'}
        </div>
        <div class="app-card-info">
          <div class="app-card-name">${app.firstName} ${app.lastName}</div>
          <div class="app-card-email">${app.email}</div>
          <span class="app-card-status status-${app.status}">${app.status}</span>
        </div>
      </div>
    `).join('');
    document.getElementById('applicationsList').innerHTML = html || '<p style="text-align: center; color: #6b7280; padding: 20px;">No applications</p>';
  } catch (err) {
    console.error('Error filtering applications:', err);
  }
}

async function viewApplication(appId) {
  try {
    const res = await fetch(`/api/applications/${appId}`);
    const app = await res.json();
    currentApplication = app;
    const infoHtml = `
      <div class="review-item"><label>Name</label><span>${app.firstName} ${app.lastName}</span></div>
      <div class="review-item"><label>Email</label><span>${app.email}</span></div>
      <div class="review-item"><label>WhatsApp</label><span>${app.whatsapp || app.countryCode + app.phoneNumber}</span></div>
      <div class="review-item"><label>Visa Type</label><span>${app.visaType}</span></div>
      <div class="review-item"><label>Submitted</label><span>${new Date(app.submittedAt).toLocaleDateString()}</span></div>
    `;
    document.getElementById('detailInfo').innerHTML = infoHtml;
    const imagesHtml = `
      ${app.photoBase64 ? `<div class="review-image" onclick="showImageModal('${app.photoBase64}')"><img src="${app.photoBase64}" alt="Photo"></div>` : ''}
      ${app.passportBase64 ? `<div class="review-image" onclick="showImageModal('${app.passportBase64}')"><img src="${app.passportBase64}" alt="Passport"></div>` : ''}
    `;
    document.getElementById('detailImages').innerHTML = imagesHtml;
    const statusHtml = `
      <div class="review-item"><label>Current Status</label><span class="app-card-status status-${app.status}">${app.status}</span></div>
      ${app.decidedAt ? `<div class="review-item"><label>Decided</label><span>${new Date(app.decidedAt).toLocaleDateString()}</span></div>` : ''}
    `;
    document.getElementById('detailStatus').innerHTML = statusHtml;
    goToScreen('adminAppDetail');
  } catch (err) {
    console.error('Error viewing application:', err);
  }
}

function approveApplication() {
  showConfirm('Approve Application?', 'This applicant will receive an approval email and WhatsApp notification.', async () => {
    try {
      const res = await fetch(`/api/applications/${currentApplication.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'approved' })
      });
      const data = await res.json();
      if (data.ok) {
        openWhatsAppNotification(currentApplication, 'approved');
        loadAdminDashboard();
        goToScreen('adminDashboard');
      }
    } catch (err) {
      alert('Error: ' + err.message);
    }
  });
}

function rejectApplication() {
  showConfirm('Reject Application?', 'This applicant will receive a rejection email and WhatsApp notification.', async () => {
    try {
      const res = await fetch(`/api/applications/${currentApplication.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'rejected' })
      });
      const data = await res.json();
      if (data.ok) {
        openWhatsAppNotification(currentApplication, 'rejected');
        loadAdminDashboard();
        goToScreen('adminDashboard');
      }
    } catch (err) {
      alert('Error: ' + err.message);
    }
  });
}

function openWhatsAppNotification(app, status) {
  const whatsapp = app.whatsapp || app.countryCode + app.phoneNumber;
  const message = status === 'approved' 
    ? `Hi ${app.firstName}, your UK visa application (Ref: ${app.id}) has been APPROVED! 🎉 Congratulations!`
    : `Hi ${app.firstName}, your UK visa application (Ref: ${app.id}) has been reviewed. Please check your email for details.`;
  const url = `https://wa.me/${whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
  window.open(url, '_blank');
}

function showConfirm(title, message, callback) {
  document.getElementById('confirmTitle').textContent = title;
  document.getElementById('confirmMessage').textContent = message;
  confirmCallback = callback;
  document.getElementById('confirmModal').classList.add('active');
}

function closeModal() {
  document.getElementById('confirmModal').classList.remove('active');
  document.getElementById('imageModal').classList.remove('active');
}

function executeConfirm() {
  if (confirmCallback) {
    confirmCallback();
    confirmCallback = null;
  }
  closeModal();
}

function showImageModal(src) {
  document.getElementById('imageModalImg').src = src;
  document.getElementById('imageModal').classList.add('active');
}
