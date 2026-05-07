let mfaTicket = null;
let token = null;
let sessionUser = null;
let lastReportPayload = null;
let cachedRoles = [];

const els = {
  authSection: document.getElementById("authSection"),
  workspace: document.getElementById("workspace"),
  sessionBadge: document.getElementById("sessionBadge"),
  btnLogout: document.getElementById("btnLogout"),
  profileLine: document.getElementById("profileLine"),
  statusText: document.getElementById("statusText"),
  productsGrid: document.getElementById("productsGrid"),
  productsHint: document.getElementById("productsHint"),
  newProductWrap: document.getElementById("newProductWrap"),
  rolesReadGrid: document.getElementById("rolesReadGrid"),
  rolesAdminGrid: document.getElementById("rolesAdminGrid"),
  usersGrid: document.getElementById("usersGrid"),
  reportTiles: document.getElementById("reportTiles"),
  reportSummary: document.getElementById("reportSummary")
};

function setStatus(message, type = "ok") {
  els.statusText.textContent = message;
  els.statusText.className = `status ${type}`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function hasAnyRole(names) {
  if (!sessionUser?.roles?.length) return false;
  return names.some((n) => sessionUser.roles.includes(n));
}

function isAdmin() {
  return hasAnyRole(["Admin"]);
}
function isGerente() {
  return hasAnyRole(["Gerente"]);
}
function isEmpleado() {
  return hasAnyRole(["Empleado"]);
}
function isAuditor() {
  return hasAnyRole(["Auditor"]);
}

async function api(path, options = {}) {
  try {
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(path, { ...options, headers });
    const text = await res.text();
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch (e) {
      data = { raw: text };
    }
    return { status: res.status, data };
  } catch (e) {
    return { status: 0, data: { message: "Sin conexion al servidor." } };
  }
}

function setBusy(button, busy, label) {
  if (!button) return;
  button.disabled = busy;
  if (busy) {
    button.dataset.prev = button.textContent;
    button.textContent = label || "...";
  } else if (button.dataset.prev) {
    button.textContent = button.dataset.prev;
  }
}

function applyWorkspaceVisibility() {
  document.querySelectorAll("#workspace [data-visible-for]").forEach((section) => {
    const roles = section.dataset.visibleFor.split(",").map((r) => r.trim());
    section.classList.toggle("hidden", !roles.some((r) => sessionUser.roles.includes(r)));
  });
}

function showWorkspace(show) {
  els.workspace.classList.toggle("hidden", !show);
  els.btnLogout.classList.toggle("hidden", !show);
  els.authSection.classList.toggle("hidden", show);
}

function logout() {
  token = null;
  mfaTicket = null;
  sessionUser = null;
  lastReportPayload = null;
  cachedRoles = [];
  els.sessionBadge.textContent = "Sin sesion";
  showWorkspace(false);
  setStatus("Sesion cerrada.", "warn");
  els.productsGrid.innerHTML = "";
  els.rolesReadGrid.innerHTML = "";
  els.rolesAdminGrid.innerHTML = "";
  els.usersGrid.innerHTML = "";
  els.reportTiles.innerHTML = "";
  els.reportSummary.textContent = "";
  els.newProductWrap.classList.add("hidden");
  els.newProductWrap.innerHTML = "";
}

document.getElementById("btnLogout").addEventListener("click", logout);

document.getElementById("btnLogin").addEventListener("click", async () => {
  const btn = document.getElementById("btnLogin");
  setBusy(btn, true, "Iniciando...");
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  if (!email || !password) {
    setStatus("Completa correo y contrasena.", "warn");
    setBusy(btn, false);
    return;
  }
  const result = await api("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
  if (result.status === 200 && result.data.mfaTicket) {
    mfaTicket = result.data.mfaTicket;
    setStatus("Credenciales correctas. Introduce MFA (revisa consola del servidor si aplica).", "ok");
  } else {
    setStatus(result.data?.message || "Error de login.", "error");
  }
  setBusy(btn, false);
});

document.getElementById("btnVerify").addEventListener("click", async () => {
  const btn = document.getElementById("btnVerify");
  setBusy(btn, true, "Verificando...");
  const code = document.getElementById("mfaCode").value.trim();
  if (!mfaTicket) {
    setStatus("Primero haz login.", "warn");
    setBusy(btn, false);
    return;
  }
  const result = await api("/api/auth/verify-mfa", {
    method: "POST",
    body: JSON.stringify({ mfaTicket, code })
  });
  if (result.status === 200 && result.data.token) {
    token = result.data.token;
    sessionUser = {
      id: result.data.user?.id ? String(result.data.user.id) : "",
      email: result.data.user?.email || "",
      fullName: result.data.user?.fullName || "",
      storeId: result.data.user?.storeId ? String(result.data.user.storeId) : "",
      roles: result.data.user?.roles || []
    };
    els.sessionBadge.textContent = sessionUser.email;
    els.profileLine.innerHTML = `<strong>${escapeHtml(sessionUser.fullName)}</strong> · ${escapeHtml(
      sessionUser.email
    )} · Roles: ${escapeHtml(sessionUser.roles.join(", ") || "(ninguno)")}`;
    applyWorkspaceVisibility();
    showWorkspace(true);
    setStatus("Bienvenido. Cargando tu espacio de trabajo...", "ok");
    await bootstrapWorkspace();
    setStatus("Listo.", "ok");
  } else {
    setStatus(result.data?.message || "MFA invalido.", "error");
  }
  setBusy(btn, false);
});

async function bootstrapWorkspace() {
  await refreshRolesRead();
  if (isAdmin()) {
    await refreshStoresAndUserForm();
    await refreshRolesAdminAndAssignSelects();
    await refreshUsersList();
    renderNewProductFormAdmin();
  } else if (isGerente()) {
    renderNewProductFormGerente();
  } else if (isEmpleado()) {
    els.newProductWrap.classList.remove("hidden");
    els.newProductWrap.innerHTML = buildNewProductFormEmpleado();
    wireNewProductEmpleado();
  } else {
    els.newProductWrap.classList.add("hidden");
  }
  setProductsHint();
  await refreshProducts();
  await refreshReport();
}

function setProductsHint() {
  let t = "";
  if (isAdmin()) t = "Administrador: control total sobre productos (todas las tiendas).";
  else if (isGerente()) t = "Gerente: gestiona productos de tu tienda. No puedes cambiar categoria desde aquí.";
  else if (isEmpleado()) t = "Empleado: consulta catalogo y solo actualiza stock.";
  else if (isAuditor()) t = "Auditor: solo lectura.";
  els.productsHint.textContent = t;
}

async function refreshRolesRead() {
  const r = await api("/api/roles");
  if (r.status !== 200) {
    els.rolesReadGrid.innerHTML = `<span class="empty">${escapeHtml(r.data?.message || "Error roles")}</span>`;
    return;
  }
  cachedRoles = r.data || [];
  els.rolesReadGrid.innerHTML = (cachedRoles || [])
    .map(
      (x) => `<article class="miniCard"><h3>${escapeHtml(x.name)}</h3><p>${escapeHtml(x.description || "")}</p></article>`
    )
    .join("");
}

async function refreshStoresAndUserForm() {
  const r = await api("/api/stores");
  const sel = document.getElementById("nuStoreId");
  sel.innerHTML = "";
  if (r.status !== 200) return;
  (r.data || []).forEach((s) => {
    const opt = document.createElement("option");
    opt.value = String(s._id || s.id);
    opt.textContent = s.name;
    sel.appendChild(opt);
  });
}

async function refreshUsersList() {
  const r = await api("/api/users");
  if (r.status !== 200) {
    els.usersGrid.innerHTML = `<span class="empty">${escapeHtml(r.data?.message || "Error usuarios")}</span>`;
    return;
  }
  const assignSel = document.getElementById("assignUserId");
  assignSel.innerHTML = "";
  (r.data || []).forEach((u) => {
    const opt = document.createElement("option");
    opt.value = String(u.id);
    opt.textContent = `${u.fullName} (${u.email})`;
    assignSel.appendChild(opt);
  });
  els.usersGrid.innerHTML = (r.data || [])
    .map(
      (u) => `
    <article class="miniCard userCard" data-user-id="${escapeHtml(String(u.id))}">
      <h3>${escapeHtml(u.fullName)}</h3>
      <p class="meta">${escapeHtml(u.email)}</p>
      <p>Tienda: ${escapeHtml(u.store || "?")}</p>
      <p>Roles: ${escapeHtml((u.roles || []).join(", "))}</p>
      <label class="inline">Activo<input type="checkbox" class="userActive" ${u.active ? "checked" : ""} /></label>
      <input type="password" class="userPwd thin" placeholder="Nueva contrasena (opcional)" />
      <div class="rowBtns">
        <button type="button" data-act="saveUser">Guardar</button>
        <button type="button" data-act="delUser" class="btnDanger">Eliminar</button>
      </div>
    </article>`
    )
    .join("");

  els.usersGrid.querySelectorAll(".userCard").forEach((card) => {
    const id = card.dataset.userId;
    card.querySelector('[data-act="saveUser"]').addEventListener("click", async () => {
      const active = card.querySelector(".userActive").checked;
      const pwd = card.querySelector(".userPwd").value;
      const body = { active };
      if (pwd) body.password = pwd;
      const res = await api(`/api/users/${id}`, { method: "PUT", body: JSON.stringify(body) });
      setStatus(res.status === 200 ? "Usuario actualizado." : res.data?.message || "Error", res.status === 200 ? "ok" : "error");
      await refreshUsersList();
    });
    card.querySelector('[data-act="delUser"]').addEventListener("click", async () => {
      if (!confirm("Eliminar usuario?")) return;
      const res = await api(`/api/users/${id}`, { method: "DELETE" });
      setStatus(res.status === 200 ? "Usuario eliminado." : res.data?.message || "Error", res.status === 200 ? "ok" : "error");
      await refreshUsersList();
    });
  });

  document.getElementById("btnUserCreate").onclick = async () => {
    const email = document.getElementById("nuEmail").value.trim();
    const password = document.getElementById("nuPassword").value;
    const fullName = document.getElementById("nuFullName").value.trim();
    const storeId = document.getElementById("nuStoreId").value;
    const res = await api("/api/users", {
      method: "POST",
      body: JSON.stringify({ email, password, fullName, storeId, active: true })
    });
    setStatus(res.status === 201 ? "Usuario creado." : res.data?.message || "Error crear usuario", res.status === 201 ? "ok" : "error");
    await refreshUsersList();
  };
}

async function refreshRolesAdminAndAssignSelects() {
  const r = await api("/api/roles");
  const assignRoleSel = document.getElementById("assignRoleId");
  assignRoleSel.innerHTML = "";
  if (r.status !== 200) return;
  (r.data || []).forEach((role) => {
    const opt = document.createElement("option");
    opt.value = String(role._id || role.id);
    opt.textContent = role.name;
    assignRoleSel.appendChild(opt);
  });

  els.rolesAdminGrid.innerHTML = (r.data || [])
    .map(
      (role) => `
    <article class="miniCard" data-role-id="${escapeHtml(String(role._id || role.id))}">
      <h3>${escapeHtml(role.name)}</h3>
      <textarea class="roleDesc">${escapeHtml(role.description || "")}</textarea>
      <div class="rowBtns">
        <button type="button" data-act="saveRole">Guardar cambios</button>
        <button type="button" data-act="delRole" class="btnDanger">Eliminar rol</button>
      </div>
    </article>`
    )
    .join("");

  els.rolesAdminGrid.querySelectorAll(".miniCard").forEach((card) => {
    const rid = card.dataset.roleId;
    card.querySelector('[data-act="saveRole"]').addEventListener("click", async () => {
      const description = card.querySelector(".roleDesc").value.trim();
      const name = prompt("Nombre del rol:", card.querySelector("h3").textContent);
      if (name === null) return;
      const res = await api(`/api/roles/${rid}`, { method: "PUT", body: JSON.stringify({ name, description }) });
      setStatus(res.status === 200 ? "Rol actualizado." : res.data?.message || "Error", res.status === 200 ? "ok" : "error");
      await refreshRolesAdminAndAssignSelects();
      await refreshRolesRead();
    });
    card.querySelector('[data-act="delRole"]').addEventListener("click", async () => {
      if (!confirm("Eliminar rol?")) return;
      const res = await api(`/api/roles/${rid}`, { method: "DELETE" });
      setStatus(
        res.status === 200 ? "Rol eliminado." : res.data?.message || "No se puede eliminar",
        res.status === 200 ? "ok" : "error"
      );
      await refreshRolesAdminAndAssignSelects();
      await refreshRolesRead();
    });
  });

  document.getElementById("btnRoleCreate").onclick = async () => {
    const name = document.getElementById("newRoleName").value.trim();
    const description = document.getElementById("newRoleDesc").value.trim();
    const res = await api("/api/roles", { method: "POST", body: JSON.stringify({ name, description }) });
    setStatus(res.status === 201 ? "Rol creado." : res.data?.message || "Error", res.status === 201 ? "ok" : "error");
    await refreshRolesAdminAndAssignSelects();
    await refreshRolesRead();
  };

  document.getElementById("btnAssignRole").onclick = async () => {
    const userId = document.getElementById("assignUserId").value;
    const roleId = document.getElementById("assignRoleId").value;
    const res = await api("/api/users/assign-role", { method: "POST", body: JSON.stringify({ userId, roleId }) });
    const ok = res.status === 201 || res.status === 200;
    setStatus(ok ? "Rol asignado." : res.data?.message || "Error", ok ? "ok" : "error");
    await refreshUsersList();
  };
}

function renderNewProductFormAdmin() {
  els.newProductWrap.classList.remove("hidden");
  els.newProductWrap.innerHTML = `
    <div class="formGrid wideForm">
      <input id="npName" placeholder="Nombre producto" />
      <input id="npCat" placeholder="Categoria" />
      <input id="npPrice" type="number" step="0.01" placeholder="Precio" />
      <input id="npStock" type="number" placeholder="Stock" />
      <label class="chk"><input type="checkbox" id="npPremium" /> Premium</label>
      <select id="npStoreId"></select>
      <input id="npDesc" placeholder="Descripcion (opcional)" />
      <button type="button" id="btnCreateProduct">Dar de alta producto</button>
    </div>`;
  api("/api/stores").then((r) => {
    const sel = document.getElementById("npStoreId");
    sel.innerHTML = "";
    if (r.status !== 200) return;
    (r.data || []).forEach((s) => {
      const o = document.createElement("option");
      o.value = String(s._id || s.id);
      o.textContent = s.name;
      sel.appendChild(o);
    });
  });
  document.getElementById("btnCreateProduct").onclick = async () => {
    const payload = {
      name: document.getElementById("npName").value.trim(),
      category: document.getElementById("npCat").value.trim(),
      price: Number(document.getElementById("npPrice").value),
      stock: Number(document.getElementById("npStock").value),
      isPremium: document.getElementById("npPremium").checked,
      storeId: document.getElementById("npStoreId").value,
      description: document.getElementById("npDesc").value.trim()
    };
    const res = await api("/api/products", { method: "POST", body: JSON.stringify(payload) });
    setStatus(res.status === 201 ? "Producto creado." : res.data?.message || "Error", res.status === 201 ? "ok" : "error");
    await refreshProducts();
  };
}

function renderNewProductFormGerente() {
  els.newProductWrap.classList.remove("hidden");
  els.newProductWrap.innerHTML = `
    <div class="formGrid">
      <input id="gName" placeholder="Nombre" />
      <input id="gCat" placeholder="Categoria" />
      <input id="gPrice" type="number" step="0.01" placeholder="Precio" />
      <input id="gStock" type="number" placeholder="Stock" />
      <label class="chk"><input type="checkbox" id="gPremium" /> Premium</label>
      <input id="gDesc" placeholder="Descripcion" />
      <button type="button" id="btnGCreate">Crear producto en mi tienda</button>
    </div>`;
  document.getElementById("btnGCreate").onclick = async () => {
    const payload = {
      name: document.getElementById("gName").value.trim(),
      category: document.getElementById("gCat").value.trim(),
      price: Number(document.getElementById("gPrice").value),
      stock: Number(document.getElementById("gStock").value),
      isPremium: document.getElementById("gPremium").checked,
      storeId: sessionUser.storeId,
      description: document.getElementById("gDesc").value.trim()
    };
    const res = await api("/api/products", { method: "POST", body: JSON.stringify(payload) });
    setStatus(res.status === 201 ? "Producto creado en tu tienda." : res.data?.message || "Error", res.status === 201 ? "ok" : "error");
    await refreshProducts();
  };
}

function buildNewProductFormEmpleado() {
  return `
    <div class="formGrid">
      <input id="eName" placeholder="Nombre" />
      <input id="eCat" placeholder="Categoria" />
      <input id="ePrice" type="number" step="0.01" placeholder="Precio" />
      <input id="eStock" type="number" placeholder="Stock" />
      <input id="eDesc" placeholder="Descripcion (opcional)" />
      <button type="button" id="btnECreate">Crear producto no premium</button>
      <span class="muted small">Premium desactivado: solo pueden crearse articulos NO premium.</span>
    </div>`;
}

function wireNewProductEmpleado() {
  const btn = document.getElementById("btnECreate");
  if (!btn) return;
  btn.onclick = async () => {
    const payload = {
      name: document.getElementById("eName").value.trim(),
      category: document.getElementById("eCat").value.trim(),
      price: Number(document.getElementById("ePrice").value),
      stock: Number(document.getElementById("eStock").value),
      isPremium: false,
      storeId: sessionUser.storeId,
      description: document.getElementById("eDesc").value.trim()
    };
    const res = await api("/api/products", { method: "POST", body: JSON.stringify(payload) });
    setStatus(res.status === 201 ? "Producto creado (no premium)." : res.data?.message || "Error", res.status === 201 ? "ok" : "error");
    await refreshProducts();
  };
}

async function refreshProducts() {
  const r = await api("/api/products");
  if (r.status !== 200) {
    els.productsGrid.innerHTML = `<span class="empty">${escapeHtml(r.data?.message || "Error catalogo")}</span>`;
    return;
  }
  const list = r.data || [];
  els.productsGrid.innerHTML = list.map((p) => productCardHtml(p)).join("");
  els.productsGrid.querySelectorAll('[data-save-product]').forEach((btn) => {
    btn.addEventListener("click", () => saveProduct(btn.dataset.id));
  });
  els.productsGrid.querySelectorAll('[data-delete-product]').forEach((btn) => {
    btn.addEventListener("click", () => deleteProduct(btn.dataset.id));
  });
  els.productsGrid.querySelectorAll('[data-save-stock]').forEach((btn) => {
    btn.addEventListener("click", () => saveStock(btn.dataset.id));
  });
}

function productCardHtml(p) {
  const sid = typeof p.storeId === "object" && p.storeId?.name ? p.storeId.name : "";
  let body = "";

  const ro = `
    <p class="meta">Tienda: ${escapeHtml(sid || "?")}</p>
    <p class="meta">Categoria (solo lectura): ${escapeHtml(p.category || "")}</p>
    <div class="kv"><span>Precio</span><strong>S/ ${Number(p.price || 0).toFixed(2)}</strong></div>
    <div class="kv"><span>Stock</span><strong>${p.stock ?? 0}</strong></div>
    <div class="tag ${p.isPremium ? "premium" : "normal"}">${p.isPremium ? "Premium" : "Regular"}</div>`;

  if (isAuditor()) {
    body = ro + `<p class="muted small">Solo lectura</p>`;
  } else if (isEmpleado()) {
    body =
      ro +
      `<label class="stack">Nuevo stock
        <input type="number" class="thin stockInput" data-pid="${p._id}" value="${escapeHtml(String(p.stock ?? 0))}" />
      </label>
      <button type="button" data-save-stock="${p._id}" class="btnSmall">Actualizar solo stock</button>`;
  } else if (isGerente()) {
    body = `
      <p class="meta">Tienda: ${escapeHtml(sid || "?")}</p>
      <input class="thin" data-field="name" value="${escapeHtml(p.name || "")}" />
      <textarea class="thin desc" data-field="description">${escapeHtml(p.description || "")}</textarea>
      <label class="muted small">Categoria (no modificable desde rol Gerente)</label>
      <input class="thin" value="${escapeHtml(p.category || "")}" disabled />
      <input type="number" step="0.01" class="thin" data-field="price" value="${escapeHtml(String(p.price ?? ""))}" />
      <input type="number" class="thin" data-field="stock" value="${escapeHtml(String(p.stock ?? ""))}" />
      <label class="chk"><input type="checkbox" data-field="isPremium" ${p.isPremium ? "checked" : ""} /> Premium</label>
      <div class="rowBtns">${p.isPremium ? "" : `<button type="button" class="btnDanger" data-delete-product="${p._id}">Eliminar producto regular</button>`}</div>
      <button type="button" data-save-product="${p._id}" class="btnSmall">Guardar cambios producto</button>`;
  } else if (isAdmin()) {
    body = `
      <p class="meta">Tienda: ${escapeHtml(sid || "?")}</p>
      <input class="thin" data-field="name" value="${escapeHtml(p.name || "")}" />
      <textarea class="thin desc" data-field="description">${escapeHtml(p.description || "")}</textarea>
      <input class="thin" data-field="category" value="${escapeHtml(p.category || "")}" />
      <input type="number" step="0.01" class="thin" data-field="price" value="${escapeHtml(String(p.price ?? ""))}" />
      <input type="number" class="thin" data-field="stock" value="${escapeHtml(String(p.stock ?? ""))}" />
      <label class="chk"><input type="checkbox" data-field="isPremium" ${p.isPremium ? "checked" : ""} /> Premium</label>
      <div class="rowBtns"><button type="button" class="btnDanger" data-delete-product="${p._id}">Eliminar producto</button></div>
      <button type="button" data-save-product="${p._id}" class="btnSmall">Guardar cambios producto</button>`;
  } else {
    body = ro;
  }

  return `<article class="miniCard product" data-product-id="${p._id}">
    <h3>${escapeHtml(p.name || "")}</h3>${body}</article>`;
}

function cardPayload(id, fieldsAll) {
  const card = document.querySelector(`[data-product-id="${id}"]`);
  const data = {};
  if (fieldsAll) {
    data.name = card.querySelector('[data-field="name"]')?.value?.trim();
    data.description = card.querySelector('[data-field="description"]')?.value?.trim();
    data.category = card.querySelector('[data-field="category"]')?.value?.trim();
    data.price = Number(card.querySelector('[data-field="price"]')?.value);
    data.stock = Number(card.querySelector('[data-field="stock"]')?.value);
    data.isPremium = card.querySelector('[data-field="isPremium"]')?.checked;
  }
  return data;
}

async function saveProduct(id) {
  let body;
  if (isGerente()) {
    body = {
      name: document.querySelector(`[data-product-id="${id}"] [data-field="name"]`).value.trim(),
      description: document.querySelector(`[data-product-id="${id}"] [data-field="description"]`).value.trim(),
      price: Number(document.querySelector(`[data-product-id="${id}"] [data-field="price"]`).value),
      stock: Number(document.querySelector(`[data-product-id="${id}"] [data-field="stock"]`).value),
      isPremium: document.querySelector(`[data-product-id="${id}"] [data-field="isPremium"]`).checked
    };
  } else {
    body = cardPayload(id, true);
  }
  const res = await api(`/api/products/${id}`, { method: "PUT", body: JSON.stringify(body) });
  setStatus(res.status === 200 ? "Producto actualizado." : res.data?.message || "Sin permiso o error ABAC", res.status === 200 ? "ok" : "error");
  await refreshProducts();
}

async function saveStock(id) {
  const inp = document.querySelector(`.stockInput[data-pid="${id}"]`);
  const stock = Number(inp?.value);
  const res = await api(`/api/products/${id}`, { method: "PUT", body: JSON.stringify({ stock }) });
  setStatus(res.status === 200 ? "Stock actualizado." : res.data?.message || "Sin permiso", res.status === 200 ? "ok" : "error");
  await refreshProducts();
}

async function deleteProduct(id) {
  if (!confirm("Eliminar producto?")) return;
  const res = await api(`/api/products/${id}`, { method: "DELETE" });
  setStatus(res.status === 200 ? "Producto eliminado." : res.data?.message || "No autorizado ABAC/RBAC", res.status === 200 ? "ok" : "error");
  await refreshProducts();
}

async function refreshReport() {
  const r = await api("/api/reports/inventory-summary");
  if (r.status !== 200) {
    els.reportTiles.innerHTML = `<span class="empty">${escapeHtml(r.data?.message || "Error reporte")}</span>`;
    return;
  }
  lastReportPayload = r.data;
  const tiles = [...(lastReportPayload.porTienda || [])];
  els.reportTiles.innerHTML =
    `<article class="miniCard kvCard"><span>Valor total inventario</span><strong>S/ ${Number(
      lastReportPayload.resumen?.valorInventario || 0
    ).toFixed(2)}</strong></article>
     <article class="miniCard kvCard"><span>Total productos (lineas)</span><strong>${lastReportPayload.resumen?.totalProductos ?? 0}</strong></article>
     <article class="miniCard kvCard"><span>Total unidades en stock</span><strong>${lastReportPayload.resumen?.totalUnidades ?? 0}</strong></article>` +
    tiles
      .map(
        (t) =>
          `<article class="miniCard"><h4>${escapeHtml(t.tienda)}</h4>
        <div class="kv"><span>Cantidades</span><strong>${t.stockTotal}</strong></div>
        <div class="kv"><span>Valor</span><strong>S/ ${Number(t.valorInventario || 0).toFixed(2)}</strong></div>
      </article>`
      )
      .join("");

  const items = lastReportPayload.items || [];
  const lines = items
    .map(
      (x) =>
        `${x.nombre}\t${x.tienda || ""}\t${x.precio}\t${x.stock}\t${x.premium}\t${x.categoria}`
    )
    .join("\n");
  els.reportSummary.textContent =
    `${items.slice(0, 12).map((x) => `· ${x.nombre} (${x.tienda || "?"}) stock ${x.stock}`).join("\n")}` +
    (items.length > 12 ? `\n… y ${items.length - 12} lineas más (descarga CSV para ver todo).` : "");

  els._csvCached = [`Nombre\tTienda\tPrecio\tStock\tPremium\tCategoria`, lines].join("\n");
}

document.getElementById("btnRefreshReport").addEventListener("click", refreshReport);

document.getElementById("btnDownloadCsv").addEventListener("click", () => {
  if (!els._csvCached) return;
  const blob = new Blob([els._csvCached], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "reporte_techstore.csv";
  a.click();
  URL.revokeObjectURL(url);
});
