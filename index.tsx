/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import markdownit from 'markdown-it';
import { windowOpen } from 'safevalues/dom';

// --- Interfaces ---
interface User {
  uid: string;
  username: string;
  fullName: string;
  group: string;
  role: 'admin' | 'student';
  avatar?: string;
  phone?: string;
  telegram?: string;
  registrationTimestamp?: Date;
}

interface Announcement {
  id: string;
  text: string;
  author: string;
  authorUsername: string;
  timestamp: Date;
  pinned: boolean;
  likes: string[]; // Array of user UIDs
}

interface File {
  id: string;
  name: string;
  link: string;
  author: string;
  timestamp: Date;
}

// --- Mock Data (No Firebase) ---
const mockUsers: User[] = [
  { uid: 'admin1', username: 'troy', fullName: 'علي ميثم كامل', group: 'A1', role: 'admin', avatar: 'https://i.ibb.co/6y1v1kP/avatar-placeholder.png', registrationTimestamp: new Date() },
  { uid: 'admin2', username: 'crryhot', fullName: 'عباس خالد ريسان', group: 'A1', role: 'admin', avatar: 'https://i.ibb.co/6y1v1kP/avatar-placeholder.png', registrationTimestamp: new Date() },
  { uid: 'admin3', username: 'manar', fullName: 'منار علي', group: 'B2', role: 'admin', avatar: 'https://i.ibb.co/6y1v1kP/avatar-placeholder.png', registrationTimestamp: new Date() },
  { uid: 'student1', username: 'ahmed', fullName: 'أحمد علي', group: 'C1', role: 'student', avatar: 'https://i.ibb.co/6y1v1kP/avatar-placeholder.png', registrationTimestamp: new Date(Date.now() - 3600 * 1000 * 5) }
];
const mockPasswords: { [username: string]: string } = {
  'troy': '20',
  'crryhot': '239',
  'manar': '28',
  'ahmed': '123456'
};
const mockAnnouncements: Announcement[] = [
  { id: 'ann1', text: 'مرحباً بالجميع في **تطبيق دفعتنا**! هذا هو أول تبليغ تجريبي.', author: 'علي ميثم كامل', authorUsername: 'troy', timestamp: new Date(), pinned: true, likes: ['student1'] },
  { id: 'ann2', text: 'سيتم عقد اجتماع هام يوم غد الساعة 10 صباحاً.', author: 'منار علي', authorUsername: 'manar', timestamp: new Date(Date.now() - 3600000), pinned: false, likes: [] }
];
const mockFiles: File[] = [
  { id: 'file1', name: 'المحاضرة الأولى - تشريح', link: '#', author: 'عباس خالد ريسان', timestamp: new Date() }
];
const mockRatings: { [uid: string]: number } = { 'student1': 4 };

// --- Main App Class ---
class Dof3tnaApp {
  currentUser: User | null;
  md: markdownit;
  onConfirmAction: (() => void) | null;
  studentTimerInterval: ReturnType<typeof setInterval> | null;
  currentView: string;

  constructor() {
    this.currentUser = null;
    this.md = markdownit({ html: true, linkify: true });
    this.onConfirmAction = null;
    this.studentTimerInterval = null;
    this.currentView = 'announcements'; // Default view
    this.init();
  }

  // --- Initialization ---
  init() {
    this.attachEventListeners();
    this.showView('login-view');

    // Hide Splash Screen
    const splashScreen = document.getElementById('splash-screen');
    if (splashScreen) {
      setTimeout(() => {
        splashScreen.style.opacity = '0';
        setTimeout(() => {
          splashScreen.style.display = 'none';
        }, 1000);
      }, 1000);
    }
  }

  // --- View Management ---
  showView(viewId: string) {
    document.querySelectorAll('.view').forEach(view => {
      (view as HTMLElement).style.display = 'none';
    });
    const view = document.getElementById(viewId);
    if (view) {
      view.style.display =
        ['login-view', 'register-view'].includes(viewId) ? 'flex' : 'block';
    }
  }

  renderAppHeader() {
    if (!this.currentUser) return;

    // Update Header
    (document.getElementById('user-fullname') as HTMLElement).textContent =
      this.currentUser.fullName;
    const headerAvatar = document.getElementById(
      'header-avatar',
    ) as HTMLImageElement;
    if (headerAvatar) {
      headerAvatar.src =
        this.currentUser.avatar ||
        'https://i.ibb.co/6y1v1kP/avatar-placeholder.png';
    }

    // Show/Hide Admin specific elements
    const studentRegisterNav = document.getElementById(
      'student-register-nav-btn',
    ) as HTMLElement;
    if (studentRegisterNav) {
      studentRegisterNav.style.display =
        this.currentUser.role === 'admin' ? 'flex' : 'none';
    }

    // Show/Hide Student specific elements
    const rateAppNav = document.getElementById(
      'rate-app-nav-btn',
    ) as HTMLElement;
    if (rateAppNav) {
      rateAppNav.style.display =
        this.currentUser.role === 'student' ? 'flex' : 'none';
    }
  }

  // --- Data Rendering (Replaces Listeners) ---
  renderAnnouncements() {
    const contentEl = document.getElementById('app-content') as HTMLElement;
    const canManage = this.currentUser?.role === 'admin';
    const fabButton = canManage ? `<button class="fab" id="add-announcement-btn" title="إضافة تبليغ"><i class="fa-solid fa-plus"></i></button>` : '';
    contentEl.innerHTML = `<div class="content-view"><div class="page-title"><h1>التبليغات</h1>${fabButton}</div><div id="announcements-list"><p class="empty-state">جار التحميل...</p></div></div>`;
    
    const announcements = [...mockAnnouncements].sort((a, b) => {
        if (a.pinned && !b.pinned) return -1;
        if (!a.pinned && b.pinned) return 1;
        return b.timestamp.getTime() - a.timestamp.getTime();
    });
    
    const listEl = document.getElementById('announcements-list') as HTMLElement;
    if (!listEl) return;
    if (announcements.length === 0) {
        listEl.innerHTML = `<p class="empty-state">لا توجد تبليغات حالياً.</p>`;
    } else {
        listEl.innerHTML = announcements.map(ann => this.createAnnouncementCard(ann)).join('');
    }
    this.attachDynamicEventListeners();
  }

  renderFiles() {
    const contentEl = document.getElementById('app-content') as HTMLElement;
    const canManage = this.currentUser?.role === 'admin';
    const fabButton = canManage ? `<button class="fab" id="add-file-btn" title="إضافة ملف"><i class="fa-solid fa-plus"></i></button>` : '';
    contentEl.innerHTML = `<div class="content-view"><div class="page-title"><h1>الملفات الدراسية</h1>${fabButton}</div><div id="files-list"><p class="empty-state">جار التحميل...</p></div></div>`;

    const files = [...mockFiles].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
    const listEl = document.getElementById('files-list') as HTMLElement;
    if(!listEl) return;
    if (files.length === 0) {
        listEl.innerHTML = `<p class="empty-state">لا توجد ملفات حالياً.</p>`;
    } else {
        listEl.innerHTML = files.map(file => this.createFileCard(file)).join('');
    }
    this.attachDynamicEventListeners();
  }

  renderStudentRegister() {
    if (this.studentTimerInterval) clearInterval(this.studentTimerInterval);
    const contentEl = document.getElementById('app-content') as HTMLElement;
    contentEl.innerHTML = `<div class="content-view"><div class="page-title"><h1>سجل الطلاب</h1></div><div id="student-list"><p class="empty-state">جار التحميل...</p></div></div>`;
    
    const students = mockUsers.filter(u => u.role === 'student');
    const listEl = document.getElementById('student-list') as HTMLElement;
    if (!listEl) return;
    if (students.length === 0) {
      listEl.innerHTML = '<p class="empty-state">لا يوجد طلاب مسجلون.</p>';
      return;
    }
    listEl.innerHTML = students.map(s => `
      <div class="student-list-item">
          <div class="student-info">
              <p><span class="label">الاسم:</span> ${s.fullName}</p>
              <p><span class="label">الكروب:</span> ${s.group}</p>
              <p><span class="label">يوزر:</span> ${s.username}</p>
              <p><span class="label">مدة التسجيل:</span> <span class="registration-timer" data-timestamp="${s.registrationTimestamp ? s.registrationTimestamp.getTime() : ''}"></span></p>
          </div>
      </div>
    `).join('');
    this.startTimers();
  }

  // --- Rendering Content ---
  createAnnouncementCard(ann: Announcement) {
    const canManage = this.currentUser?.role === 'admin';
    const isAdminPost = ['علي ميثم كامل', 'عباس خالد ريسان', 'منار علي'].includes(
      ann.author,
    );
    const authorClass = isAdminPost ? 'admin-name' : '';
    const liked = this.currentUser
      ? ann.likes.includes(this.currentUser.uid)
      : false;
    const date = ann.timestamp.toLocaleString('ar-EG');

    return `
        <div class="card announcement-card ${ann.pinned ? 'pinned' : ''}" data-id="${ann.id}">
            <div class="card-header">
                 ${
                   canManage
                     ? `
                    <div class="card-actions">
                         <button class="pin-btn" title="تثبيت"><i class="fa-solid ${ann.pinned ? 'fa-thumbtack' : 'fa-thumbtack'}"></i></button>
                        <button class="delete-btn" title="حذف"><i class="fa-solid fa-trash-alt"></i></button>
                    </div>
                `
                     : ''
                 }
            </div>
            <div class="card-content">${this.md.render(ann.text)}</div>
            <div class="card-footer">
                <div>
                    <span class="poster-name ${authorClass}">${ann.author}</span>
                    <br>
                    <span>${date}</span>
                </div>
                <button class="like-btn ${liked ? 'liked' : ''}" data-id="${ann.id}">
                    <i class="fa-solid fa-heart"></i> ${ann.likes.length}
                </button>
            </div>
        </div>
    `;
  }

  createFileCard(file: File) {
    const canManage = this.currentUser?.role === 'admin';
    return `
        <div class="card file-card" data-id="${file.id}">
            <div class="card-header">
                <a href="${file.link}" target="_blank" rel="noopener noreferrer">
                    <i class="fa-solid fa-file-alt"></i>
                    <span class="card-title">${file.name}</span>
                </a>
                ${canManage ? `<button class="delete-btn" title="حذف"><i class="fa-solid fa-trash-alt"></i></button>` : ''}
            </div>
        </div>
      `;
  }

  renderTools() {
    const contentEl = document.getElementById('app-content') as HTMLElement;
    contentEl.innerHTML = `
        <div class="content-view">
             <div class="page-title"><h1>الأدوات</h1></div>
             <div class="tools-grid">
                <div class="tool-card" data-url="https://www.ilovepdf.com/ar/jpg_to_pdf"><i class="fa-solid fa-file-image"></i><span>صورة الى PDF</span></div>
                <div class="tool-card" data-url="https://www.ilovepdf.com/ar/word_to_pdf"><i class="fa-solid fa-file-word"></i><span>Word الى PDF</span></div>
                <div class="tool-card" data-url="https://www.ilovepdf.com/ar/excel_to_pdf"><i class="fa-solid fa-file-excel"></i><span>Excel الى PDF</span></div>
                <div class="tool-card" data-url="https://www.ilovepdf.com/ar/powerpoint_to_pdf"><i class="fa-solid fa-file-powerpoint"></i><span>PowerPoint الى PDF</span></div>
                <div class="tool-card" data-url="https://chatgpt.com/"><i class="fa-solid fa-robot"></i><span>ذكاء اصطناعي</span></div>
             </div>
        </div>
     `;
    this.attachDynamicEventListeners();
  }

  renderRateApp() {
    if (!this.currentUser) return;
    const contentEl = document.getElementById('app-content') as HTMLElement;

    const userRating = mockRatings[this.currentUser.uid] || 0;

    contentEl.innerHTML = `
        <div class="content-view rate-container">
            <div class="page-title" style="justify-content:center;"><h1>تقييم التطبيق</h1></div>
            <p>ما هو تقييمك لتطبيق دفعتنا؟</p>
            <div class="stars" id="rating-stars">
                ${[1, 2, 3, 4, 5].map(i => `<i class="fa-solid fa-star" data-value="${i}"></i>`).join('')}
            </div>
            <p id="rating-thanks" style="display:none; color: var(--color-gold);">شكراً لتقييمك!</p>
            <div id="ratings-summary"></div>
        </div>
    `;
    this.updateStars(userRating);
    this.renderRatingsSummary();
    this.attachDynamicEventListeners();
  }

  formatTimeSince(timestamp: Date) {
    if (!timestamp) return 'غير متوفر';
    const now = Date.now();
    const secondsPast = Math.floor((now - timestamp.getTime()) / 1000);

    const hours = Math.floor(secondsPast / 3600);
    const minutes = Math.floor((secondsPast % 3600) / 60);
    const seconds = secondsPast % 60;

    return [hours, minutes, seconds]
      .map(v => String(v).padStart(2, '0'))
      .join(':');
  }

  startTimers() {
    if (this.studentTimerInterval) clearInterval(this.studentTimerInterval);

    const updateTimers = () => {
      document.querySelectorAll('.registration-timer').forEach(timerEl => {
        const timestampMs = (timerEl as HTMLElement).dataset.timestamp;
        if (timestampMs) {
          const ts = new Date(Number(timestampMs));
          timerEl.textContent = this.formatTimeSince(ts);
        } else {
          timerEl.textContent = 'لحظات...';
        }
      });
    };
    updateTimers();
    this.studentTimerInterval = setInterval(updateTimers, 1000);
  }

  // --- Data & State Management ---
  login(username, password) {
    const user = mockUsers.find(u => u.username === username);
    if (user && mockPasswords[username] === password) {
        this.currentUser = user;
        if (this.currentUser.username === 'manar') {
            document.body.classList.add('theme-manar');
        } else {
            document.body.className = '';
        }
        this.showView('app-view');
        this.renderAppHeader();
        this.navigateTo('announcements');
        return { success: true };
    }
    return { success: false, message: 'اسم المستخدم أو الرمز السري غير صحيح.' };
  }

  register(userData) {
    if (mockUsers.some(u => u.username === userData.username)) {
      return { success: false, message: 'اسم المستخدم هذا موجود بالفعل.' };
    }
    if (userData.password.length < 6) {
      return { success: false, message: 'الرمز السري يجب أن يتكون من 6 أحرف على الأقل.' };
    }

    const isAdmin = ['troy', 'crryhot', 'manar'].includes(userData.username);
    const newUser: User = {
      uid: `user_${Date.now()}`,
      username: userData.username,
      fullName: userData.fullName,
      group: userData.group,
      role: isAdmin ? 'admin' : 'student',
      registrationTimestamp: new Date(),
      avatar: 'https://i.ibb.co/6y1v1kP/avatar-placeholder.png'
    };

    mockUsers.push(newUser);
    mockPasswords[userData.username] = userData.password;

    // Auto-login after registration
    this.currentUser = newUser;
    this.showView('app-view');
    this.renderAppHeader();
    this.navigateTo('announcements');

    this.showToast('تم تسجيل حسابك بنجاح. أهلاً بك!');
    return { success: true };
  }

  logout() {
    if (this.studentTimerInterval) clearInterval(this.studentTimerInterval);
    this.studentTimerInterval = null;
    this.currentUser = null;
    document.body.className = '';
    this.showView('login-view');
  }

  updateProfile(data: Partial<User>) {
    if (!this.currentUser) return;
    const userIndex = mockUsers.findIndex(u => u.uid === this.currentUser!.uid);
    if (userIndex > -1) {
        mockUsers[userIndex] = { ...mockUsers[userIndex], ...data };
        this.currentUser = mockUsers[userIndex]; // Update current user state
        this.renderAppHeader();
    }
  }

  // --- Event Handlers ---
  attachEventListeners() {
    // Login & Register
    document.getElementById('login-form')?.addEventListener('submit', e => {
      e.preventDefault();
      const username = (document.getElementById('username') as HTMLInputElement).value;
      const password = (document.getElementById('password') as HTMLInputElement).value;
      const result = this.login(username, password);
      if (!result.success) {
        (document.getElementById('login-error') as HTMLElement).textContent =
          result.message || 'فشل تسجيل الدخول.';
      }
    });

    document.getElementById('register-form')?.addEventListener('submit', e => {
      e.preventDefault();
      const user = {
        username: (document.getElementById('reg-username') as HTMLInputElement).value,
        password: (document.getElementById('reg-password') as HTMLInputElement).value,
        fullName: (document.getElementById('reg-fullname') as HTMLInputElement).value,
        group: (document.getElementById('reg-group') as HTMLInputElement).value,
      };
      const result = this.register(user);
      if (!result.success) {
        (document.getElementById('register-error') as HTMLElement).textContent =
          result.message || 'فشل التسجيل.';
      }
    });

    document
      .getElementById('show-register-link')
      ?.addEventListener('click', e => {
        e.preventDefault();
        this.showView('register-view');
      });
    document.getElementById('show-login-link')?.addEventListener('click', e => {
      e.preventDefault();
      this.showView('login-view');
    });

    // Header
    document
      .getElementById('logout-btn')
      ?.addEventListener('click', () => this.logout());
    document
      .getElementById('profile-btn')
      ?.addEventListener('click', () => this.openProfileModal());
    document
      .getElementById('refresh-btn')
      ?.addEventListener('click', () => this.refreshCurrentView());

    // Navigation
    document.querySelector('.bottom-nav')?.addEventListener('click', e => {
      const target = (e.target as HTMLElement).closest('.nav-btn');
      if (target) {
        const view = target.getAttribute('data-view');
        if (view) {
          this.navigateTo(view);
        }
      }
    });

    // Modals
    document.querySelectorAll('.close-modal-btn').forEach(btn => {
      btn.addEventListener('click', () => this.closeAllModals());
    });
    document.getElementById('profile-form')?.addEventListener('submit', e => {
      e.preventDefault();
      this.handleProfileUpdate();
    });
    document
      .getElementById('add-announcement-form')
      ?.addEventListener('submit', e => {
        e.preventDefault();
        this.handleAddAnnouncement();
      });
    document.getElementById('add-file-form')?.addEventListener('submit', e => {
      e.preventDefault();
      this.handleAddFile();
    });
    document
      .getElementById('change-avatar-btn')
      ?.addEventListener('click', () => {
        (document.getElementById('avatar-upload') as HTMLElement).click();
      });
    document.getElementById('avatar-upload')?.addEventListener('change', e => {
      this.handleAvatarChange(e);
    });
    // Confirmation Modal Buttons
    document
      .getElementById('confirm-delete-btn')
      ?.addEventListener('click', () => {
        if (this.onConfirmAction) this.onConfirmAction();
        this.closeAllModals();
      });
    document
      .getElementById('cancel-delete-btn')
      ?.addEventListener('click', () => {
        this.closeAllModals();
      });
  }
  
  navigateTo(view: string) {
      if (this.studentTimerInterval) {
        clearInterval(this.studentTimerInterval);
        this.studentTimerInterval = null;
      }
      this.updateActiveNav(view);
      
      switch (view) {
        case 'announcements':
          this.renderAnnouncements();
          break;
        case 'files':
          this.renderFiles();
          break;
        case 'tools':
          this.renderTools();
          break;
        case 'rate':
          this.renderRateApp();
          break;
        case 'register':
          this.renderStudentRegister();
          break;
      }
  }

  attachDynamicEventListeners() {
    document.getElementById('add-announcement-btn')?.addEventListener('click', () => {
        this.openModal('add-announcement-modal');
    });
    document.getElementById('add-file-btn')?.addEventListener('click', () => {
      this.openModal('add-file-modal');
    });

    document.querySelectorAll('.card').forEach(card => {
      card.addEventListener('click', async e => {
        const target = e.target as HTMLElement;
        const id = (card as HTMLElement).dataset.id;
        if (!id) return;

        if (target.closest('.delete-btn')) {
          if (card.classList.contains('announcement-card')) {
            this.showConfirmationModal(
              'هل أنت متأكد من حذف هذا التبليغ؟',
              () => this.deleteAnnouncement(id),
            );
          }
          if (card.classList.contains('file-card')) {
            this.showConfirmationModal(
              'هل أنت متأكد من حذف هذا الملف؟',
              () => this.deleteFile(id),
            );
          }
        }
        if (target.closest('.pin-btn')) this.togglePinAnnouncement(id);
        if (target.closest('.like-btn')) this.toggleLike(id);
      });
    });

    document.querySelectorAll('.tool-card').forEach(card => {
      card.addEventListener('click', () => {
        const url = (card as HTMLElement).dataset.url;
        if (url) windowOpen(window, url, '_blank', 'noopener');
      });
    });

    document.getElementById('rating-stars')?.addEventListener('click', e => {
      const target = e.target as HTMLElement;
      if (target.matches('.fa-star')) {
        const value = Number(target.dataset.value);
        this.handleRating(value);
      }
    });
  }

  // --- Modal Logic ---
  openModal(id: string) {
    document.getElementById(id)!.style.display = 'flex';
  }
  closeModal(id: string) {
    document.getElementById(id)!.style.display = 'none';
  }
  closeAllModals() {
    document.querySelectorAll('.modal-overlay').forEach(modal => {
      (modal as HTMLElement).style.display = 'none';
    });
    this.onConfirmAction = null;
  }
  showConfirmationModal(message: string, onConfirm: () => void) {
    this.onConfirmAction = onConfirm;
    document.getElementById('confirmation-message')!.textContent = message;
    this.openModal('confirmation-modal');
  }

  openProfileModal() {
    if (!this.currentUser) return;
    (document.getElementById('profile-fullname') as HTMLInputElement).value = this.currentUser.fullName;
    (document.getElementById('profile-group') as HTMLInputElement).value = this.currentUser.group;
    (document.getElementById('profile-phone') as HTMLInputElement).value = this.currentUser.phone || '';
    (document.getElementById('profile-telegram') as HTMLInputElement).value = this.currentUser.telegram || '';
    (document.getElementById('modal-avatar') as HTMLImageElement).src =
      this.currentUser.avatar || 'https://i.ibb.co/6y1v1kP/avatar-placeholder.png';
    this.openModal('profile-modal');
  }

  handleProfileUpdate() {
    const data = {
      fullName: (document.getElementById('profile-fullname') as HTMLInputElement).value,
      group: (document.getElementById('profile-group') as HTMLInputElement).value,
      phone: (document.getElementById('profile-phone') as HTMLInputElement).value,
      telegram: (document.getElementById('profile-telegram') as HTMLInputElement).value,
    };
    this.updateProfile(data);
    this.closeModal('profile-modal');
    this.showToast('تم تحديث الملف الشخصي بنجاح');
  }

  handleAvatarChange(event: Event) {
    const file = (event.target as HTMLInputElement)?.files?.[0];
    if (!file || !this.currentUser) return;

    const reader = new FileReader();
    reader.onload = e => {
      const newAvatarUrl = e.target?.result as string;
      if (newAvatarUrl) {
          this.updateProfile({ avatar: newAvatarUrl });
          (document.getElementById('modal-avatar') as HTMLImageElement).src = newAvatarUrl;
          this.showToast('تم تحديث الصورة بنجاح');
      }
    };
    reader.readAsDataURL(file);
  }

  handleAddAnnouncement() {
    if (this.currentUser?.role !== 'admin') return;
    const text = (document.getElementById('announcement-text') as HTMLTextAreaElement).value;
    if (text.trim() && this.currentUser) {
      const newAnnouncement: Announcement = {
        id: `ann_${Date.now()}`,
        text,
        author: this.currentUser.fullName,
        authorUsername: this.currentUser.username,
        timestamp: new Date(),
        pinned: false,
        likes: [],
      };
      mockAnnouncements.push(newAnnouncement);
      this.closeModal('add-announcement-modal');
      (document.getElementById('add-announcement-form') as HTMLFormElement).reset();
      this.renderAnnouncements();
    }
  }

  handleAddFile() {
    if (this.currentUser?.role !== 'admin') return;
    const name = (document.getElementById('file-name') as HTMLInputElement).value;
    const link = (document.getElementById('file-link') as HTMLInputElement).value;

    if (name.trim() && link.trim() && this.currentUser) {
       const newFile: File = {
           id: `file_${Date.now()}`,
           name,
           link,
           author: this.currentUser.fullName,
           timestamp: new Date(),
       };
      mockFiles.push(newFile);
      this.closeModal('add-file-modal');
      (document.getElementById('add-file-form') as HTMLFormElement).reset();
      this.renderFiles();
    }
  }

  // --- Action Handlers ---
  deleteAnnouncement(id: string) {
    const index = mockAnnouncements.findIndex(ann => ann.id === id);
    if (index > -1) {
        mockAnnouncements.splice(index, 1);
        this.renderAnnouncements();
    }
  }

  deleteFile(id: string) {
    const index = mockFiles.findIndex(file => file.id === id);
    if (index > -1) {
        mockFiles.splice(index, 1);
        this.renderFiles();
    }
  }

  togglePinAnnouncement(id: string) {
    const ann = mockAnnouncements.find(ann => ann.id === id);
    if (ann) {
      ann.pinned = !ann.pinned;
      this.renderAnnouncements();
    }
  }

  toggleLike(annId: string) {
    if (!this.currentUser) return;
    const ann = mockAnnouncements.find(ann => ann.id === annId);
    if (ann) {
      const likeIndex = ann.likes.indexOf(this.currentUser.uid);
      if (likeIndex > -1) {
        ann.likes.splice(likeIndex, 1);
      } else {
        ann.likes.push(this.currentUser.uid);
      }
      this.renderAnnouncements();
    }
  }

  handleRating(value: number) {
    if (!this.currentUser) return;
    mockRatings[this.currentUser.uid] = value;
    this.updateStars(value);
    this.renderRatingsSummary();
  }

  // --- UI Helpers ---
  refreshCurrentView() {
    this.navigateTo(this.currentView);
    this.showToast('تم تحديث المحتوى', 'fa-solid fa-check-circle');
  }

  updateActiveNav(view: string) {
    this.currentView = view;
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-view') === view);
    });
  }

  updateStars(value: number) {
    document.querySelectorAll('#rating-stars .fa-star').forEach(star => {
      const starValue = Number((star as HTMLElement).dataset.value);
      star.classList.toggle('selected', starValue <= value);
    });
    if (value > 0) {
        (document.getElementById('rating-thanks') as HTMLElement).style.display = 'block';
    }
  }

  renderRatingsSummary() {
    const summaryEl = document.getElementById('ratings-summary');
    if (summaryEl) {
       const ratings = Object.values(mockRatings);
       if (ratings.length === 0) {
           summaryEl.innerHTML = '';
           return;
       }
       const totalRating = ratings.reduce((sum, r) => sum + r, 0);
       const average = (totalRating / ratings.length).toFixed(1);
       summaryEl.innerHTML = `<p>المتوسط العام للتقييم: ${average} / 5 (من ${ratings.length} تقييم)</p>`;
    }
  }

  showToast(message: string, iconClass = 'fa-solid fa-circle-check') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<i class="${iconClass}"></i> <span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, 5000);
  }
}

// Start the app
new Dof3tnaApp();