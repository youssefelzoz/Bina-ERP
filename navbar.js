document.body.classList.add('preload-transitions');

// ============================================================================
// 🔐 0. ثابت المفتاح السري للتوقيع (Front-End Guard)
// ============================================================================
const _BINA_SALT = 'BINA_ERP_SALT_2025_X9K';


/**
 * يتحقق من صحة توقيع كائن المستخدم لمنع التلاعب من الـ Console أو DevTools.
 * @param {object} user كائن المستخدم المخزن في localStorage
 * @returns {boolean}
 */
function validateSignature(user) {
    if (!user || !user.id || !user.username || !user.signature) return false;
    const expected = btoa(`${user.id}:${user.username}:${_BINA_SALT}`);
    return user.signature === expected;
}

// نجعل validateSignature متاحة عالمياً لكل الصفحات
window.validateSignature = validateSignature;

// ============================================================================
// 1. حماية المسارات (Route Guard) - منع الدخول للصفحات المحظورة
// ============================================================================
(function protectRoute() {
    const path = window.location.pathname;
    const currentPage = path.split('/').pop() || 'index.html';
    const isLoginPage = currentPage === 'login.html';
    const currentUser = JSON.parse(localStorage.getItem('bina_current_user'));

    // 1. إذا لم يكن هناك مستخدم مسجل الدخول
    if (!currentUser) {
        if (!isLoginPage) window.location.href = 'login.html';
        return;
    }

    // 2. 🔐 التحقق من صحة التوقيع – حماية من التلاعب في DevTools
    if (!isLoginPage && !validateSignature(currentUser)) {
        localStorage.removeItem('bina_current_user');
        alert('انتهت صلاحية الجلسة أو تم العبث بها. يرجى تسجيل الدخول من جديد.');
        window.location.href = 'login.html';
        return;
    }

    // 3. إذا كان في صفحة login وهو مسجل، يوجه لصفحته الرئيسية
    if (isLoginPage) {
        const target = currentUser.homePage || 'index.html';
        window.location.replace(target);
        return;
    }

    const perms = currentUser.permissions || { admin: false, pages: [] };
    const isAdmin = perms.admin === true;
    const allowedPages = perms.pages || [];
    const myHome = currentUser.homePage || 'index.html';

    // 4. الأدمن يرى كل شيء
    if (isAdmin) return;

    // 5. التحقق من صلاحية الصفحة الحالية
    let isAllowed = allowedPages.includes(currentPage);

    // 6. التعامل مع صفحة index.html كصفحة عادية
    if (currentPage === 'index.html') {
        if (!isAllowed) {
            window.location.replace(myHome);
        }
        return;
    }

    // 7. للصفحات الأخرى: إذا لم يسمح له، يوجه إلى صفحته الرئيسية
    if (!isAllowed) {
        alert('عفواً، لا تملك صلاحية لهذه الصفحة.');
        window.location.replace(myHome);
        return;
    }

    // 8. إذا كانت الصفحة الحالية هي نفس الصفحة الرئيسية، لا تفعل شيئاً
    if (currentPage === myHome) return;

    // 9. تأكد من أن الصفحة الرئيسية نفسها ضمن الصلاحيات (لتفادي الحلقات)
    if (myHome !== 'index.html' && !allowedPages.includes(myHome)) {
        const fallback = allowedPages.length > 0 ? allowedPages[0] : 'index.html';
        currentUser.homePage = fallback;
        localStorage.setItem('bina_current_user', JSON.stringify(currentUser));
        if (currentPage !== fallback) {
            window.location.replace(fallback);
        }
    }
})();



// ============================================================================
// 2. بناء القائمة الجانبية (Sidebar) وتنفيذ صلاحيات الأفعال (Actions)
// ============================================================================
document.addEventListener("DOMContentLoaded", () => {
    const container = document.getElementById('navbar-container');
    const currentUser = JSON.parse(localStorage.getItem('bina_current_user'));

    // 💡 تطبيق مصفوفة الأفعال (إخفاء أزرار الحذف، التعديل، والإضافة)
    if (currentUser) {
        applyActionPermissions(currentUser.permissions || { admin: false, actions: {}, pages: [] });
    }

    if (!container || !currentUser) return;

    const perms = currentUser.permissions || { admin: false, pages: [], actions: {} };
    const isAdmin = perms.admin === true;
    const allowedPages = perms.pages || [];
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';

    // دالة مساعدة لتحديد هل المستخدم يملك صلاحية رؤية الصفحة دي
    const canSee = (pageId) => isAdmin || allowedPages.includes(pageId);

    let sidebarHTML = `
        <div class="sidebar-header">
            <i class="bi bi-buildings-fill"></i>
            <span>أركان للمقاولات</span>
        </div>
        <div class="sidebar-menu">
        `;

    if (canSee('index.html')) {
        sidebarHTML += `
            <a href="index.html" class="single-link" data-page="index.html">
                <i class="bi bi-grid-1x2-fill"></i><span class="txt">غرفة العمليات</span>
            </a>
        `;
    }

    // 1. المقاولات العامة
    if (canSee('projects.html') || canSee('invoices.html') || canSee('subcontractors.html') || canSee('petty-cash.html')) {
        sidebarHTML += `
            <div class="nav-group">
                <div class="nav-header" onclick="toggleSidebarAccordion(this)">
                    <i class="bi bi-building-fill-gear icon-main"></i><span class="txt">المقاولات العامة</span>
                    <i class="bi bi-chevron-left chevron"></i>
                </div>
                <div class="nav-submenu">
                    ${canSee('projects.html') ? '<a href="projects.html" class="submenu-item" data-page="projects.html"><i class="bi bi-kanban"></i><span class="txt">المشاريع والمقايسات</span></a>' : ''}
                    ${canSee('invoices.html') ? '<a href="invoices.html" class="submenu-item" data-page="invoices.html"><i class="bi bi-file-earmark-text"></i><span class="txt">المستخلصات</span></a>' : ''}
                    ${canSee('subcontractors.html') ? '<a href="subcontractors.html" class="submenu-item" data-page="subcontractors.html"><i class="bi bi-tools"></i><span class="txt">مقاولي الباطن</span></a>' : ''}
                    ${canSee('petty-cash.html') ? '<a href="petty-cash.html" class="submenu-item" data-page="petty-cash.html"><i class="bi bi-cash-stack"></i><span class="txt">عهد مهندسي الموقع</span></a>' : ''}
                </div>
            </div>
        `;
    }

    // 2. التشطيبات الخاصة
    if (canSee('finishing.html')) {
        sidebarHTML += `
            <div class="nav-group">
                <div class="nav-header" onclick="toggleSidebarAccordion(this)">
                    <i class="bi bi-house-heart-fill icon-main"></i><span class="txt">التشطيبات الخاصة</span>
                    <i class="bi bi-chevron-left chevron"></i>
                </div>
                <div class="nav-submenu">
                    <a href="finishing.html" class="submenu-item" data-page="finishing.html"><i class="bi bi-paint-bucket"></i><span class="txt">حسابات الأهالي (B2C)</span></a>
                </div>
            </div>
        `;
    }

    // 3. المالية والحسابات
    if (canSee('receipt.html') || canSee('payment.html') || canSee('vouchers-history.html') || canSee('banks.html') || canSee('insurances.html') || canSee('partners.html')) {
        sidebarHTML += `
            <div class="nav-group">
                <div class="nav-header" onclick="toggleSidebarAccordion(this)">
                    <i class="bi bi-cash-coin icon-main"></i><span class="txt">المالية والحسابات</span>
                    <i class="bi bi-chevron-left chevron"></i>
                </div>
                <div class="nav-submenu">
                    ${canSee('receipt.html') ? '<a href="receipt.html" class="submenu-item" data-page="receipt.html"><i class="bi bi-journal-arrow-down"></i><span class="txt">سند قبض نقدية</span></a>' : ''}
                    ${canSee('payment.html') ? '<a href="payment.html" class="submenu-item" data-page="payment.html"><i class="bi bi-journal-arrow-up"></i><span class="txt">سند صرف نقدية</span></a>' : ''}
                    ${canSee('vouchers-history.html') ? '<a href="vouchers-history.html" class="submenu-item" data-page="vouchers-history.html"><i class="bi bi-clock-history"></i><span class="txt">سجل السندات</span></a>' : ''}
                    ${canSee('banks.html') ? '<a href="banks.html" class="submenu-item" data-page="banks.html"><i class="bi bi-safe2"></i><span class="txt">البنوك والخزائن</span></a>' : ''}
                    ${canSee('insurances.html') ? '<a href="insurances.html" class="submenu-item" data-page="insurances.html"><i class="bi bi-shield-check"></i><span class="txt">التأمينات والمحتجزات</span></a>' : ''}
                    ${canSee('partners.html') ? '<a href="partners.html" class="submenu-item" data-page="partners.html"><i class="bi bi-pie-chart"></i><span class="txt">أرباح ومسحوبات الشركاء</span></a>' : ''}
                </div>
            </div>
        `;
    }

    // 4. إدارة الخامات
    if (canSee('stock-add.html') || canSee('stock-issue.html') || canSee('stock-transfer.html') || canSee('inventory-balances.html') || canSee('contacts.html')) {
        sidebarHTML += `
            <div class="nav-group">
                <div class="nav-header" onclick="toggleSidebarAccordion(this)">
                    <i class="bi bi-boxes icon-main"></i><span class="txt">إدارة الخامات</span>
                    <i class="bi bi-chevron-left chevron"></i>
                </div>
                <div class="nav-submenu">
                    ${canSee('stock-add.html') ? '<a href="stock-add.html" class="submenu-item" data-page="stock-add.html"><i class="bi bi-box-arrow-in-right"></i><span class="txt">إذن توريد خامات</span></a>' : ''}
                    ${canSee('stock-issue.html') ? '<a href="stock-issue.html" class="submenu-item" data-page="stock-issue.html"><i class="bi bi-box-arrow-left"></i><span class="txt">إذن صرف للموقع</span></a>' : ''}
                    ${canSee('stock-transfer.html') ? '<a href="stock-transfer.html" class="submenu-item" data-page="stock-transfer.html"><i class="bi bi-arrow-left-right"></i><span class="txt">تحويل عهد/مواقع</span></a>' : ''}
                    ${canSee('inventory-balances.html') ? '<a href="inventory-balances.html" class="submenu-item" data-page="inventory-balances.html"><i class="bi bi-box-seam"></i><span class="txt">أرصدة المخازن</span></a>' : ''}
                    ${canSee('contacts.html') ? '<a href="contacts.html" class="submenu-item" data-page="contacts.html"><i class="bi bi-briefcase"></i><span class="txt">جهات الإسناد والموردين</span></a>' : ''}
                </div>
            </div>
        `;
    }

    // 5. الموارد البشرية
    if (canSee('hr.html') || canSee('payroll.html')) {
        sidebarHTML += `
            <div class="nav-group">
                <div class="nav-header" onclick="toggleSidebarAccordion(this)">
                    <i class="bi bi-people-fill icon-main"></i><span class="txt">الموارد البشرية</span>
                    <i class="bi bi-chevron-left chevron"></i>
                </div>
                <div class="nav-submenu">
                    ${canSee('hr.html') ? '<a href="hr.html" class="submenu-item" data-page="hr.html"><i class="bi bi-calendar-check"></i><span class="txt">الحضور واليوميات</span></a>' : ''}
                    ${canSee('payroll.html') ? '<a href="payroll.html" class="submenu-item" data-page="payroll.html"><i class="bi bi-wallet2"></i><span class="txt">الرواتب والسلف</span></a>' : ''}
                </div>
            </div>
        `;
    }

    // 6. الإدارة والنظام
    if (canSee('reports.html') || canSee('users.html') || canSee('settings.html')) {
        sidebarHTML += `
            <div class="nav-group">
                <div class="nav-header" onclick="toggleSidebarAccordion(this)">
                    <i class="bi bi-shield-lock-fill icon-main"></i><span class="txt">لوحة تحكم الإدارة</span>
                    <i class="bi bi-chevron-left chevron"></i>
                </div>
                <div class="nav-submenu">
                    ${canSee('reports.html') ? '<a href="reports.html" class="submenu-item" data-page="reports.html"><i class="bi bi-bar-chart"></i><span class="txt">التقارير التحليلية</span></a>' : ''}
                    ${canSee('users.html') ? '<a href="users.html" class="submenu-item" data-page="users.html"><i class="bi bi-person-vcard"></i><span class="txt">الموظفين والصلاحيات</span></a>' : ''}
                    ${canSee('settings.html') ? '<a href="settings.html" class="submenu-item" data-page="settings.html"><i class="bi bi-gear"></i><span class="txt">إعدادات النظام</span></a>' : ''}
                </div>
            </div>
        `;
    }

    sidebarHTML += `
        </div>
        <div class="sidebar-footer">
            ${isAdmin ? '<a href="settings.html" class="settings-link" data-page="settings.html"><i class="bi bi-gear"></i></a>' : ''}
            <a href="#" class="logout-link" onclick="logout()">
                <i class="bi bi-power"></i><span class="txt">تسجيل الخروج</span>
            </a>
        </div>
    `;

    container.innerHTML = sidebarHTML;

    // تفعيل الصفحة الحالية وفتح الأكورديون
    const activeLink = container.querySelector(`[data-page="${currentPage}"]`);
    if (activeLink) {
        activeLink.classList.add('active');
        const parentGroup = activeLink.closest('.nav-group');
        if (parentGroup) parentGroup.classList.add('open');
    }

    setTimeout(() => { document.body.classList.remove('preload-transitions'); }, 100);

    // ========== إنشاء زر الهامبرجر للهواتف ==========
    if (!document.querySelector('.mobile-menu-toggle')) {
        const toggleBtn = document.createElement('button');
        toggleBtn.className = 'mobile-menu-toggle';
        toggleBtn.innerHTML = '<i class="bi bi-list"></i>';
        toggleBtn.setAttribute('aria-label', 'القائمة');
        toggleBtn.onclick = function (e) {
            e.stopPropagation();
            const navbar = document.getElementById('navbar-container');
            navbar.classList.toggle('mobile-open');

            let overlay = document.querySelector('.mobile-overlay');
            if (!overlay) {
                overlay = document.createElement('div');
                overlay.className = 'mobile-overlay';
                document.body.appendChild(overlay);
                overlay.onclick = function () {
                    document.getElementById('navbar-container').classList.remove('mobile-open');
                    overlay.classList.remove('active');
                    document.body.classList.remove('menu-open');
                };
            }

            if (navbar.classList.contains('mobile-open')) {
                overlay.classList.add('active');
                document.body.classList.add('menu-open');
            } else {
                overlay.classList.remove('active');
                document.body.classList.remove('menu-open');
            }
        };
        document.body.appendChild(toggleBtn);
    }

    // ========== إغلاق القائمة تلقائياً عند النقر على أي رابط (للموبايل) ==========
    const allNavLinks = container.querySelectorAll('a');
    allNavLinks.forEach(link => {
        link.addEventListener('click', () => {
            if (window.innerWidth <= 768) {
                const navbar = document.getElementById('navbar-container');
                const overlay = document.querySelector('.mobile-overlay');
                navbar.classList.remove('mobile-open');
                if (overlay) overlay.classList.remove('active');
                document.body.classList.remove('menu-open');
            }
        });
    });

    // ========== عند تغيير حجم الشاشة لأكبر من 768px، أغلق القائمة إذا كانت مفتوحة ==========
    window.addEventListener('resize', function () {
        if (window.innerWidth > 768) {
            const navbar = document.getElementById('navbar-container');
            if (navbar.classList.contains('mobile-open')) {
                navbar.classList.remove('mobile-open');
                const overlay = document.querySelector('.mobile-overlay');
                if (overlay) overlay.classList.remove('active');
                document.body.classList.remove('menu-open');
            }
        }
    });
});

// اللوجيك اللي بيفتح أكورديون القائمة الجانبية ويقفل الباقي
window.toggleSidebarAccordion = function (element) {
    const currentGroup = element.parentElement;
    document.querySelectorAll('.nav-group').forEach(group => {
        if (group !== currentGroup) group.classList.remove('open');
    });
    currentGroup.classList.toggle('open');
}

function logout() {
    localStorage.removeItem('bina_current_user');
    window.location.href = 'login.html';
}

window.toggleMobileMenu = function () {
    document.getElementById('navbar-container').classList.toggle('mobile-open');
}

// ============================================================================
// 3. دالة تنفيذ صلاحيات الأفعال (إخفاء أزرار الحذف، التعديل، والإضافة)
// ============================================================================
function applyActionPermissions(perms) {
    if (perms.admin) return;

    const actions = perms.actions || { add: false, edit: false, delete: false };
    let style = document.createElement('style');
    let css = '';

    if (!actions.add) {
        css += `
            .btn-add, .btn-primary:not(.force-show), .btn-success:not(.force-show), 
            [onclick*="add"], [onclick*="create"], [onclick*="new"], 
            .add-card, [id*="btnAdd"] { display: none !important; }
        `;
    }
    if (!actions.edit) {
        css += `
            .btn-edit, [onclick*="edit"], [onclick*="update"], 
            .edit-btn, [class*="edit"]:not(.no-hide) { display: none !important; }
        `;
    }
    if (!actions.delete) {
        css += `
            .btn-delete, [onclick*="delete"], [onclick*="remove"], 
            .delete-btn, [class*="delete"]:not(.no-hide) { display: none !important; }
        `;
    }
    style.innerHTML = css;
    document.head.appendChild(style);
}

// --- تفعيل نظام الصلاحيات الموحد (Global Permissions) ---
(function applyGlobalPermissions() {
    const user = JSON.parse(localStorage.getItem('bina_current_user')) || { permissions: { admin: false, actions: {} } };

    // إضافة كلاسات للـ body بناءً على الصلاحيات
    if (user.permissions.admin || user.permissions.actions.edit) document.body.classList.add('can-edit');
    if (user.permissions.admin || user.permissions.actions.delete) document.body.classList.add('can-delete');

    // زرع قواعد CSS في كل الصفحات لإخفاء الأزرار ديناميكياً
    const style = document.createElement('style');
    style.innerHTML = `
        /* إخفاء أزرار التعديل والحذف لمن لا يملك الصلاحية */
        body:not(.can-edit) .btn-edit, 
        body:not(.can-edit) .edit-btn,
        body:not(.can-edit) [onclick*="edit"] { 
            display: none !important; 
        }
        body:not(.can-delete) .btn-delete, 
        body:not(.can-delete) .delete-btn,
        body:not(.can-delete) [onclick*="delete"] { 
            display: none !important; 
        }
    `;
    document.head.appendChild(style);
})();