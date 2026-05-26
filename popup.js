// popup.js — SmartFill v2 con CV maestro y matching inteligente

/* ════════════════════════════════════════════════════════════════
   DICCIONARIO DE CAMPOS DEL CV
   Cada campo del CV tiene una lista de "keywords" (sinónimos) usados
   para detectar a qué campo del formulario corresponde.
   El orden importa: claves más específicas primero.
   ════════════════════════════════════════════════════════════════ */
var CV_KEYS = [
  // Cuenta (login/registro) — específicos primero
  { id: "password",      keywords: ["confirmar contrasena","confirmacion contrasena","repetir contrasena","verificar contrasena","contrasena","password","confirm password","repeat password","verify password","new password","clave","pwd"] },
  { id: "username",      keywords: ["nombre de usuario","username","user name","nombre usuario"] },

  // Documento (debe ir ANTES de "número" genérico)
  { id: "docType",       keywords: ["tipo de documento","tipo documento","tipo de identificacion","tipo identificacion","tipo doc","documento tipo","id type","document type"] },
  { id: "docNumber",     keywords: ["numero de documento","numero documento","numero de identificacion","cedula","identificacion","dni","nuip","no documento","document number","id number","national id"] },

  // Nombres (específicos primero)
  { id: "firstName",     keywords: ["primer nombre","nombres","first name","given name","forename","nombre de pila"] },
  { id: "lastName",      keywords: ["primer apellido","apellido paterno","apellidos","last name","surname","family name","apellido"] },
  { id: "fullName",      keywords: ["nombre completo","full name","nombre y apellido","nombre"] },

  // Contacto
  { id: "email",         keywords: ["correo electronico","correo","email","e-mail","mail"] },
  { id: "phone",         keywords: ["celular","movil","mobile","telefono celular","numero celular","whatsapp","cellular","cell phone"] },
  { id: "landline",      keywords: ["telefono fijo","fijo","landline","home phone","telefono casa"] },
  { id: "phoneGeneric",  keywords: ["telefono","phone","tel"] }, // fallback para "teléfono" sin más

  // Ubicación
  { id: "address",       keywords: ["direccion","domicilio","address","street","calle"] },
  { id: "city",          keywords: ["ciudad","municipio","city","localidad"] },
  { id: "state",         keywords: ["departamento","provincia","estado","region","state"] },
  { id: "country",       keywords: ["pais","country","nacion"] },
  { id: "postalCode",    keywords: ["codigo postal","postal code","zip","cp"] },
  { id: "nationality",   keywords: ["nacionalidad","nationality"] },

  // Personal
  { id: "birthDate",     keywords: ["fecha de nacimiento","fecha nacimiento","birth date","date of birth","dob","nacimiento"] },
  { id: "gender",        keywords: ["genero","sexo","gender","sex"] },
  { id: "maritalStatus", keywords: ["estado civil","marital status"] },

  // Profesional
  { id: "currentRole",   keywords: ["cargo actual","puesto actual","profesion","ocupacion","current position","job title","posicion","titulo profesional"] },
  { id: "yearsExp",      keywords: ["años de experiencia","anos de experiencia","experiencia laboral","years of experience","experience years","tiempo de experiencia"] },
  { id: "salary",        keywords: ["aspiracion salarial","salario esperado","pretension salarial","expected salary","salary expectation","salario","pretensiones"] },
  { id: "linkedin",      keywords: ["linkedin","perfil linkedin"] },
  { id: "website",       keywords: ["portafolio","portfolio","sitio web","website","pagina web","web personal","url"] },
  { id: "summary",       keywords: ["resumen profesional","perfil profesional","sobre ti","sobre mi","about me","summary","biografia","presentacion","descripcion personal"] },
  { id: "skills",        keywords: ["habilidades","competencias","skills","aptitudes","conocimientos"] },
  { id: "languages",     keywords: ["idiomas","languages","lenguas"] },

  // Educación
  { id: "eduLevel",      keywords: ["nivel educativo","nivel academico","nivel de estudios","education level","grado academico","escolaridad"] },
  { id: "university",    keywords: ["universidad","institucion educativa","institucion","colegio","school","university","instituto"] },
  { id: "degree",        keywords: ["titulo obtenido","titulo academico","carrera","programa academico","degree","major","profesion estudiada"] },
  { id: "graduationYear",keywords: ["año de graduacion","ano de graduacion","fecha graduacion","graduation year","año graduacion"] },
  { id: "eduStatus",     keywords: ["estado academico","estado estudios","estado de estudios"] },

  // Experiencia
  { id: "lastCompany",   keywords: ["empresa","compañia","compania","company","employer","ultima empresa","empresa actual"] },
  { id: "lastRole",      keywords: ["ultimo cargo","cargo ocupado","posicion ocupada","role"] },
  { id: "lastStart",     keywords: ["fecha de inicio","start date","desde","inicio"] },
  { id: "lastEnd",       keywords: ["fecha de fin","fecha de finalizacion","end date","hasta","fin"] },
  { id: "lastRoleDesc",  keywords: ["funciones","responsabilidades","job description","tareas","logros","descripcion del cargo","descripcion puesto"] }
];

// Mapeo de equivalentes para autocomplete= HTML5
var AUTOCOMPLETE_MAP = {
  "given-name": "firstName", "additional-name": "firstName",
  "family-name": "lastName",
  "name": "fullName",
  "email": "email", "username": "username",
  "current-password": "password", "new-password": "password",
  "tel": "phone", "tel-national": "phone", "tel-local": "phone",
  "street-address": "address", "address-line1": "address", "address-line2": "address",
  "address-level1": "state", "address-level2": "city",
  "country": "country", "country-name": "country",
  "postal-code": "postalCode",
  "bday": "birthDate", "bday-day": "birthDate", "bday-month": "birthDate", "bday-year": "birthDate",
  "sex": "gender",
  "organization": "lastCompany", "organization-title": "currentRole",
  "url": "website"
};

var savedProfiles = [];
var cvData        = {};   // { firstName:"Juan", ... }
var sfMemory      = {};   // { "<label_normalizado>": { label, value } }  - memoria de cualquier campo aprendido
var activeTab     = null;
var currentDomain = "";
var scannedFields = [];   // [{index,label,type,autocomplete,name,id,placeholder,options,matchedKey,memoryValue}]

/* ══ INIT ══════════════════════════════════════════════════════ */
document.addEventListener("DOMContentLoaded", function () {

  // Tabs
  document.getElementById("t0").addEventListener("click", function(){ goTab(0); });
  document.getElementById("t1").addEventListener("click", function(){ goTab(1); });
  document.getElementById("t2").addEventListener("click", function(){ goTab(2); });

  // Botones de la pestaña Rellenar
  document.getElementById("btn-autofill").addEventListener("click", doAutoFillFromCV);
  document.getElementById("btn-fill").addEventListener("click", doFillManualValues);
  document.getElementById("btn-remember").addEventListener("click", doRememberAll);
  document.getElementById("btn-save").addEventListener("click", doSavePerDomain);

  // CV
  document.getElementById("btn-save-cv").addEventListener("click", saveCV);

  // Toggle mostrar/ocultar contraseña
  document.getElementById("cv-show-pwd").addEventListener("change", function(){
    document.getElementById("cv-password").type = this.checked ? "text" : "password";
  });

  // Re-escanear manual
  document.getElementById("btn-rescan").addEventListener("click", function(){
    var btn = this;
    btn.classList.add("spinning");
    scanPage(function(){ btn.classList.remove("spinning"); });
  });

  // Re-escanear automáticamente cuando el popup vuelve a tener foco
  // (ej: usuario abrió un modal en la página y volvió al popup)
  window.addEventListener("focus", function(){
    if (activeTab && activeTab.url && activeTab.url.startsWith("http")) {
      scanPage();
    }
  });

  // Toggle secciones
  document.querySelectorAll(".section-h").forEach(function(h){
    h.addEventListener("click", function(){ this.parentElement.classList.toggle("open"); });
  });

  document.getElementById("search").addEventListener("input", renderSaved);

  // Cargar datos
  chrome.storage.local.get(["sf_profiles","sf_cv","sf_memory"], function (data) {
    savedProfiles = data.sf_profiles || [];
    cvData        = data.sf_cv       || {};
    sfMemory      = data.sf_memory   || {};
    loadCVIntoForm();
    renderSaved();
    renderMemoryList();
  });

  // Obtener pestaña activa y escanear
  chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
    if (!tabs || !tabs[0]) return;
    activeTab = tabs[0];

    if (activeTab.url && activeTab.url.startsWith("http")) {
      try {
        currentDomain = new URL(activeTab.url).hostname.replace(/^www\./, "");
        document.getElementById("site-lbl").textContent = currentDomain;
        document.getElementById("site-bar").style.display = "block";
      } catch(e) {}
      scanPage();
    } else {
      setArea('<div class="warn-bar">Abre una página web para usar SmartFill.</div>');
      document.getElementById("scan-summary").innerHTML = "";
    }
  });
});

/* ══ TABS ══════════════════════════════════════════════════════ */
function goTab(n) {
  for (var i = 0; i < 3; i++) {
    document.getElementById("t"+i).classList.toggle("on", i===n);
    document.getElementById("p"+i).classList.toggle("on", i===n);
  }
  if (n === 2) renderSaved();
}

/* ══ CV: cargar/guardar ═══════════════════════════════════════ */
var CV_INPUT_IDS = [
  "username","password",
  "firstName","lastName","docType","docNumber","birthDate","gender","maritalStatus","nationality",
  "email","phone","landline","address","country","state","city","postalCode","linkedin","website",
  "currentRole","yearsExp","salary","summary","skills","languages",
  "eduLevel","university","degree","graduationYear","eduStatus",
  "lastCompany","lastRole","lastStart","lastEnd","lastRoleDesc"
];

function loadCVIntoForm() {
  CV_INPUT_IDS.forEach(function(id){
    var el = document.getElementById("cv-" + id);
    if (el && cvData[id] != null) el.value = cvData[id];
  });
}

function saveCV() {
  var out = {};
  CV_INPUT_IDS.forEach(function(id){
    var el = document.getElementById("cv-" + id);
    if (el) out[id] = el.value.trim();
  });
  // Genera fullName si no existe
  if (!out.fullName && (out.firstName || out.lastName)) {
    out.fullName = (out.firstName + " " + out.lastName).trim();
  }
  cvData = out;
  chrome.storage.local.set({ sf_cv: cvData }, function(){
    if (chrome.runtime.lastError) toast("Error al guardar: " + chrome.runtime.lastError.message);
    else { toast("✓ CV guardado"); renderScanSummary(); }
  });
}

/* ══ ESCANEAR PÁGINA ═══════════════════════════════════════════ */
function scanPage(done) {
  done = done || function(){};
  setArea('<div class="warn-bar">Escaneando campos...</div>');

  chrome.scripting.executeScript({
    target: { tabId: activeTab.id, allFrames: true },
    func: function() {
      // Helper: limpia el texto de un nodo quitando el contenido de inputs/selects
      function cleanText(node, exclude) {
        var clone = node.cloneNode(true);
        clone.querySelectorAll("input, textarea, select, button, script, style").forEach(function(n){ n.remove(); });
        return clone.innerText.replace(/\s+/g, " ").trim();
      }

      // Convierte name/id como "firstName" o "first_name" en "First Name"
      function humanize(s) {
        if (!s) return "";
        return String(s)
          .replace(/[_\-\.]+/g, " ")
          .replace(/([a-z])([A-Z])/g, "$1 $2")
          .replace(/\s+/g, " ")
          .trim();
      }

      // Helper: encontrar la mejor etiqueta para un campo
      function findLabel(el) {
        var txt;

        // 1. <label for="id">
        if (el.id) {
          try {
            var lb = document.querySelector('label[for="' + CSS.escape(el.id) + '"]');
            if (lb) { txt = cleanText(lb); if (txt) return txt; }
          } catch(e) {}
        }

        // 2. label envolvente directo
        var parentLabel = el.closest("label");
        if (parentLabel) { txt = cleanText(parentLabel); if (txt) return txt; }

        // 3. aria-label
        var aria = el.getAttribute("aria-label");
        if (aria && aria.trim()) return aria.trim();

        // 4. aria-labelledby (puede ser varios IDs)
        var labelledby = el.getAttribute("aria-labelledby");
        if (labelledby) {
          var parts = labelledby.split(/\s+/).map(function(id){
            var r = document.getElementById(id);
            return r ? cleanText(r) : "";
          }).filter(Boolean);
          if (parts.length) return parts.join(" ");
        }

        // 5. title
        if (el.title && el.title.trim()) return el.title.trim();

        // 6. Subir por contenedores y buscar elementos tipo label/heading
        var node = el.parentElement;
        for (var depth = 0; depth < 6 && node; depth++) {
          // Buscar label/legend/heading dentro del contenedor
          var candidates = node.querySelectorAll(
            "label, legend, [role='heading'], " +
            ".freebirdFormviewerComponentsQuestionBaseTitle, " +
            ".form-label, .field-label, .input-label, .control-label, " +
            "[class*='Label'], [class*='label'], [class*='title']"
          );
          for (var ci = 0; ci < candidates.length; ci++) {
            var cand = candidates[ci];
            // Ignorar si envuelve al input pero contiene OTRO input (probable que sea label de otro)
            if (cand.contains(el)) {
              var others = cand.querySelectorAll("input, textarea, select");
              var hasOther = false;
              for (var oi = 0; oi < others.length; oi++) {
                if (others[oi] !== el) { hasOther = true; break; }
              }
              if (hasOther) continue;
            } else {
              // Si no contiene al input, asegurar que tampoco contenga otros inputs
              if (cand.querySelector("input, textarea, select")) continue;
            }
            txt = cleanText(cand);
            if (txt && txt.length < 200) return txt;
          }
          node = node.parentElement;
        }

        // 7. Hermano(s) anterior(es) con texto
        var prev = el.previousElementSibling;
        var hops = 0;
        while (prev && hops < 3) {
          if (!/^(INPUT|TEXTAREA|SELECT|BUTTON)$/i.test(prev.tagName) &&
              !prev.querySelector("input, textarea, select")) {
            txt = cleanText(prev);
            if (txt && txt.length < 200) return txt;
          }
          prev = prev.previousElementSibling;
          hops++;
        }

        // 8. Hermano anterior del padre (label como bloque hermano)
        var parent = el.parentElement;
        if (parent) {
          var prevSib = parent.previousElementSibling;
          var hops2 = 0;
          while (prevSib && hops2 < 2) {
            if (!prevSib.querySelector("input, textarea, select")) {
              txt = cleanText(prevSib);
              if (txt && txt.length < 200) return txt;
            }
            prevSib = prevSib.previousElementSibling;
            hops2++;
          }
        }

        // 9. placeholder
        if (el.placeholder && el.placeholder.trim()) return el.placeholder.trim();

        // 10. data-* hints comunes
        var dataAttrs = ["data-label","data-name","data-field","data-test","data-testid","data-qa"];
        for (var di = 0; di < dataAttrs.length; di++) {
          var v = el.getAttribute(dataAttrs[di]);
          if (v && v.trim()) return humanize(v);
        }

        // 11. name / id legibilizado
        if (el.name) { var h1 = humanize(el.name); if (h1) return h1; }
        if (el.id)   { var h2 = humanize(el.id);   if (h2) return h2; }

        return "";
      }

      var nodes = Array.from(document.querySelectorAll("input, textarea, select"));
      nodes = nodes.filter(function(el) {
        var bad = ["hidden","submit","button","image","reset","file","checkbox","radio"];
        if (el.tagName === "INPUT" && bad.indexOf(el.type) !== -1) return false;
        if (el.disabled || el.readOnly) return false;
        var r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      });

      return nodes.map(function(el, i) {
        var info = {
          index: i,
          tag: el.tagName.toLowerCase(),
          type: (el.type || "text").toLowerCase(),
          name: (el.name || "").toString(),
          elId: (el.id || "").toString(),
          autocomplete: (el.getAttribute("autocomplete") || "").toString(),
          placeholder: (el.placeholder || "").toString(),
          label: findLabel(el).substring(0, 120),
          options: null
        };
        if (el.tagName === "SELECT") {
          info.options = Array.from(el.options).map(function(o){
            return { value: o.value, text: o.text };
          });
        }
        return info;
      });
    }
  }, function(results) {
    if (chrome.runtime.lastError) {
      setArea('<div class="warn-bar">⚠️ Sin acceso a esta página. Prueba en una oferta de empleo (Magneto, elempleo, LinkedIn, etc.).</div>');
      renderScanSummary();
      done();
      return;
    }
    // Combina resultados de todos los frames
    var fields = [];
    (results || []).forEach(function(r){
      if (r && r.result) fields = fields.concat(r.result);
    });
    if (!fields.length) {
      setArea('<div class="warn-bar">No se encontraron campos en esta página. Si abriste un modal o cambiaste de paso, usa <b>Re-escanear</b>.</div>');
      renderScanSummary();
      done();
      return;
    }
    // Re-indexar globalmente (porque vienen de varios frames)
    fields.forEach(function(f, i){ f.index = i; });

    // Hacer matching contra el CV y la memoria
    fields.forEach(function(f){
      f.matchedKey = matchFieldToCV(f);
      f.memoryValue = null;
      // Si no encontró match en CV o el CV no tiene ese dato, buscar en memoria
      if (!f.matchedKey || !cvData[f.matchedKey]) {
        f.memoryValue = lookupMemory(f);
      }
    });

    scannedFields = fields;
    renderFields();
    renderScanSummary();
    done();
  });
}

/* ══ MATCHING: campo del formulario → clave del CV ════════════ */
function normalize(s) {
  return String(s||"")
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")  // quitar acentos
    .replace(/[_\-]/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ").trim();
}

/* ══ MEMORIA: busca un valor aprendido por label ══════════════ */
function lookupMemory(f) {
  if (!sfMemory || !f.label) return null;
  var key = normalize(f.label);
  if (!key) return null;
  // 1. match exacto
  if (sfMemory[key]) return sfMemory[key].value;
  // 2. match exacto contra name/id/placeholder
  var alt = [f.name, f.elId, f.placeholder].map(normalize).filter(Boolean);
  for (var i = 0; i < alt.length; i++) {
    if (sfMemory[alt[i]]) return sfMemory[alt[i]].value;
  }
  // 3. fuzzy: contains
  for (var memKey in sfMemory) {
    if (memKey.length < 3) continue;
    if (key.indexOf(memKey) !== -1 || memKey.indexOf(key) !== -1) {
      return sfMemory[memKey].value;
    }
  }
  return null;
}

function matchFieldToCV(f) {
  if (f.autocomplete && AUTOCOMPLETE_MAP[f.autocomplete]) {
    return AUTOCOMPLETE_MAP[f.autocomplete];
  }
  // Pistas por type
  if (f.type === "password") return "password";
  if (f.type === "email") return "email";
  if (f.type === "tel")   return "phone";
  if (f.type === "url" && f.tag === "input") {
    // Si en la etiqueta dice linkedin
    if (normalize(f.label + " " + f.name + " " + f.elId).indexOf("linkedin") !== -1) return "linkedin";
    return "website";
  }

  // 2. juntar todos los textos (label, name, id, placeholder) y normalizar
  var hay = normalize([f.label, f.name, f.elId, f.placeholder].join(" "));
  if (!hay) return null;

  // 3. recorrer diccionario, primer match gana (ordenado de específico a general)
  for (var i = 0; i < CV_KEYS.length; i++) {
    var entry = CV_KEYS[i];
    for (var j = 0; j < entry.keywords.length; j++) {
      var kw = entry.keywords[j];
      if (hay.indexOf(kw) !== -1) {
        // teléfono genérico → si tengo phone úsalo, sino landline
        if (entry.id === "phoneGeneric") {
          return cvData.phone ? "phone" : (cvData.landline ? "landline" : "phone");
        }
        return entry.id;
      }
    }
  }
  return null;
}

/* ══ RENDER ════════════════════════════════════════════════════ */
function renderFields() {
  var html = scannedFields.map(function(f, i) {
    var sourceBadge = "";
    if (f.matchedKey && cvData[f.matchedKey]) {
      sourceBadge = '<span class="pill matched">✓ CV: ' + esc(prettyKey(f.matchedKey)) + '</span>';
    } else if (f.memoryValue) {
      sourceBadge = '<span class="pill matched" style="background:#fef3c7;color:#a16207">📚 Memoria</span>';
    } else if (f.matchedKey) {
      sourceBadge = '<span class="pill">CV: ' + esc(prettyKey(f.matchedKey)) + ' (vacío)</span>';
    }
    var typeLabel = f.tag === "select" ? "select" : f.type;
    var inputType = (f.type === "password") ? "password"
                  : (f.type === "email")    ? "email"
                  : (f.type === "tel")      ? "tel"
                  : (f.type === "date")     ? "date"
                  : (f.type === "number")   ? "number"
                  : "text";
    // Pre-llenado: CV primero, luego memoria
    var prefilled = "";
    if (f.matchedKey && cvData[f.matchedKey]) prefilled = esc(cvData[f.matchedKey]);
    else if (f.memoryValue) prefilled = esc(f.memoryValue);
    // Etiqueta visible
    var displayLabel = f.label && f.label.trim()
      ? f.label.trim()
      : (f.tag === "select" ? "Lista desplegable #" + (i+1) : "Campo sin etiqueta #" + (i+1));
    return '<div class="field-row">' +
      '<div class="field-label">' + esc(displayLabel) +
        ' <span class="pill">' + esc(typeLabel) + '</span>' + sourceBadge +
      '</div>' +
      '<input type="' + inputType + '" class="sf-input" data-idx="' + i + '" ' +
        'placeholder="' + esc(displayLabel) + '" value="' + prefilled + '">' +
      '</div>';
  }).join("");
  setArea(html);
}

function renderScanSummary() {
  var sm = document.getElementById("scan-summary");
  if (!scannedFields.length) { sm.innerHTML = ""; return; }
  var fromCV  = scannedFields.filter(function(f){ return f.matchedKey && cvData[f.matchedKey]; }).length;
  var fromMem = scannedFields.filter(function(f){ return !(f.matchedKey && cvData[f.matchedKey]) && f.memoryValue; }).length;
  var total = scannedFields.length;
  var ready = fromCV + fromMem;
  if (ready > 0) {
    var detail = [];
    if (fromCV)  detail.push(fromCV + " desde CV");
    if (fromMem) detail.push(fromMem + " desde memoria");
    sm.innerHTML = '<div class="success-bar">✓ ' + ready + ' de ' + total + ' campo(s) listos (' + detail.join(", ") + ').</div>';
  } else if (Object.keys(cvData).length === 0 && Object.keys(sfMemory).length === 0) {
    sm.innerHTML = '<div class="warn-bar">⚠ Aún no tienes datos guardados. Escribe los valores abajo y dale a <b>💾 Recordar todo</b> para que los aprenda.</div>';
  } else {
    sm.innerHTML = '<div class="warn-bar">Detecté ' + total + ' campo(s) con etiquetas nuevas. Escribe los valores y dale a <b>💾 Recordar todo</b>.</div>';
  }
}

function prettyKey(k) {
  var map = {
    username:"Usuario", password:"Contraseña",
    firstName:"Nombres", lastName:"Apellidos", fullName:"Nombre completo",
    docType:"Tipo doc.", docNumber:"Nº documento", birthDate:"Nacimiento",
    gender:"Género", maritalStatus:"Estado civil", nationality:"Nacionalidad",
    email:"Email", phone:"Celular", landline:"Fijo",
    address:"Dirección", city:"Ciudad", state:"Departamento", country:"País", postalCode:"CP",
    currentRole:"Cargo", yearsExp:"Años exp.", salary:"Salario",
    linkedin:"LinkedIn", website:"Web", summary:"Resumen",
    skills:"Habilidades", languages:"Idiomas",
    eduLevel:"Nivel educ.", university:"Institución", degree:"Título",
    graduationYear:"Año grad.", eduStatus:"Estado est.",
    lastCompany:"Empresa", lastRole:"Cargo prev.", lastStart:"Inicio", lastEnd:"Fin",
    lastRoleDesc:"Funciones"
  };
  return map[k] || k;
}

function setArea(html) { document.getElementById("scan-area").innerHTML = html; }

/* ══ AUTORRELLENAR DESDE CV ════════════════════════════════════ */
function doAutoFillFromCV() {
  if (!activeTab) { toast("No hay pestaña activa."); return; }
  if (!scannedFields.length) { toast("No hay campos detectados."); return; }

  // Construir instrucciones combinando CV + memoria
  var instructions = scannedFields.map(function(f) {
    var val = null;
    if (f.matchedKey && cvData[f.matchedKey]) val = cvData[f.matchedKey];
    else if (f.memoryValue) val = f.memoryValue;
    if (val == null || val === "") return null;
    return { index: f.index, value: String(val), isSelect: f.tag === "select", options: f.options };
  }).filter(Boolean);

  if (!instructions.length) {
    toast("Nada para rellenar. Llena Mi CV o usa 💾 Recordar para aprender.");
    return;
  }

  executeFill(instructions, function(filled){
    toast("✓ Rellenados " + filled + " de " + instructions.length);
  });
}

/* ══ RECORDAR TODO LO ESCRITO ═════════════════════════════════ */
function doRememberAll() {
  var toCV = 0, toMem = 0;
  document.querySelectorAll(".sf-input").forEach(function(inp){
    var val = inp.value.trim();
    if (!val) return;
    var idx = parseInt(inp.dataset.idx);
    var f = scannedFields[idx];
    if (!f) return;

    // Si el campo tiene match en CV → actualizar el CV
    if (f.matchedKey && CV_INPUT_IDS.indexOf(f.matchedKey) !== -1) {
      cvData[f.matchedKey] = val;
      toCV++;
    }
    // Adicional: guardar también en memoria por label, para que se rellene
    // aunque el sitio use un label raro que no esté en el diccionario
    if (f.label && f.label.trim()) {
      var key = normalize(f.label);
      if (key && key.length >= 2) {
        sfMemory[key] = { label: f.label.trim(), value: val };
        toMem++;
      }
    }
  });

  if (!toCV && !toMem) { toast("Escribe algo primero."); return; }

  chrome.storage.local.set({ sf_cv: cvData, sf_memory: sfMemory }, function(){
    if (chrome.runtime.lastError) { toast("Error: " + chrome.runtime.lastError.message); return; }
    toast("✓ Aprendido (" + toCV + " CV, " + toMem + " memoria)");
    loadCVIntoForm();
    renderMemoryList();
    // Re-renderizar para mostrar los nuevos badges
    scannedFields.forEach(function(f){
      f.memoryValue = lookupMemory(f);
    });
    renderScanSummary();
  });
}

/* ══ RENDER LISTA DE MEMORIA EN MI CV ═════════════════════════ */
function renderMemoryList() {
  var box = document.getElementById("memory-list");
  if (!box) return;
  var keys = Object.keys(sfMemory);
  if (!keys.length) {
    box.innerHTML = '<div class="empty" style="padding:12px 0">Vacío. Usa 💾 <b>Recordar todo</b> en la pestaña Rellenar para enseñarle nuevos campos.</div>';
    return;
  }
  // Ordenar alfabéticamente por label
  keys.sort(function(a,b){
    return (sfMemory[a].label || "").localeCompare(sfMemory[b].label || "");
  });
  box.innerHTML = "";
  keys.forEach(function(k){
    var entry = sfMemory[k];
    var row = document.createElement("div");
    row.className = "field-row";
    row.style.padding = "8px 10px";
    var isPwd = /password|contrasena|clave/i.test(k);
    row.innerHTML =
      '<div class="field-label" style="margin-bottom:6px">' + esc(entry.label) + '</div>' +
      '<div style="display:flex; gap:6px; align-items:center">' +
        '<input type="' + (isPwd ? "password" : "text") + '" class="mem-input" data-key="' + esc(k) + '" value="' + esc(entry.value) + '" style="flex:1">' +
        '<button class="ibtn del mem-del" data-key="' + esc(k) + '" title="Eliminar">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>' +
        '</button>' +
      '</div>';
    box.appendChild(row);
  });
  // Listeners
  box.querySelectorAll(".mem-input").forEach(function(inp){
    inp.addEventListener("change", function(){
      var k = this.dataset.key;
      if (sfMemory[k]) {
        sfMemory[k].value = this.value;
        chrome.storage.local.set({ sf_memory: sfMemory }, function(){
          toast("✓ Actualizado");
        });
      }
    });
  });
  box.querySelectorAll(".mem-del").forEach(function(btn){
    btn.addEventListener("click", function(){
      var k = this.dataset.key;
      if (!confirm("¿Eliminar este dato memorizado?")) return;
      delete sfMemory[k];
      chrome.storage.local.set({ sf_memory: sfMemory }, function(){
        toast("Eliminado");
        renderMemoryList();
      });
    });
  });
}

/* ══ RELLENAR CON VALORES ESCRITOS A MANO ARRIBA ══════════════ */
function doFillManualValues() {
  if (!activeTab) { toast("No hay pestaña activa."); return; }
  var instructions = [];
  document.querySelectorAll(".sf-input").forEach(function(inp){
    if (inp.value.trim()) {
      var idx = parseInt(inp.dataset.idx);
      var f = scannedFields[idx];
      instructions.push({
        index: idx,
        value: inp.value,
        isSelect: f && f.tag === "select",
        options: f && f.options
      });
    }
  });
  if (!instructions.length) { toast("Escribe al menos un valor."); return; }
  executeFill(instructions, function(filled){
    toast("✓ Rellenados " + filled + " campo(s)");
  });
}

/* ══ EJECUTOR: inyecta función en la página ═══════════════════ */
function executeFill(instructions, cb) {
  chrome.scripting.executeScript({
    target: { tabId: activeTab.id, allFrames: true },
    func: function(instructions) {
      var els = Array.from(document.querySelectorAll("input, textarea, select")).filter(function(el) {
        var bad = ["hidden","submit","button","image","reset","file","checkbox","radio"];
        if (el.tagName === "INPUT" && bad.indexOf(el.type) !== -1) return false;
        if (el.disabled || el.readOnly) return false;
        var r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      });

      function setNativeValue(el, value) {
        try {
          var proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype
                    : el.tagName === "SELECT"   ? HTMLSelectElement.prototype
                    : HTMLInputElement.prototype;
          var desc = Object.getOwnPropertyDescriptor(proto, "value");
          if (desc && desc.set) { desc.set.call(el, value); return; }
        } catch(e) {}
        el.value = value;
      }

      function fire(el) {
        // Secuencia de eventos para que React/Vue/Angular detecten el cambio
        try { el.dispatchEvent(new Event("focus",       { bubbles:true })); } catch(e){}
        try { el.dispatchEvent(new KeyboardEvent("keydown", { bubbles:true, key:"a" })); } catch(e){}
        try { el.dispatchEvent(new InputEvent("beforeinput", { bubbles:true, cancelable:true, inputType:"insertText" })); } catch(e){}
        try { el.dispatchEvent(new InputEvent("input",  { bubbles:true, inputType:"insertText" })); } catch(e){}
        try { el.dispatchEvent(new KeyboardEvent("keyup",   { bubbles:true, key:"a" })); } catch(e){}
        try { el.dispatchEvent(new Event("change",      { bubbles:true })); } catch(e){}
        try { el.dispatchEvent(new Event("blur",        { bubbles:true })); } catch(e){}
      }

      function pickSelectOption(el, target) {
        // Normaliza para comparar
        var norm = function(s) {
          return String(s||"").toLowerCase()
            .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
            .trim();
        };
        var t = norm(target);
        // 1. match exacto por value
        for (var i = 0; i < el.options.length; i++) {
          if (norm(el.options[i].value) === t) return el.options[i].value;
        }
        // 2. match exacto por texto
        for (var j = 0; j < el.options.length; j++) {
          if (norm(el.options[j].text) === t) return el.options[j].value;
        }
        // 3. match parcial por texto
        for (var k = 0; k < el.options.length; k++) {
          var ot = norm(el.options[k].text);
          if (ot && (ot.indexOf(t) !== -1 || t.indexOf(ot) !== -1)) return el.options[k].value;
        }
        return null;
      }

      var filled = 0;
      instructions.forEach(function(inst) {
        var el = els[inst.index];
        if (!el) return;
        try {
          el.focus();
          if (el.tagName === "SELECT") {
            var optVal = pickSelectOption(el, inst.value);
            if (optVal !== null) {
              setNativeValue(el, optVal);
              fire(el);
              filled++;
            }
          } else if (el.type === "date") {
            // Asegurar YYYY-MM-DD
            var v = inst.value;
            if (/^\d{4}-\d{2}-\d{2}/.test(v)) {
              setNativeValue(el, v.substring(0,10));
              fire(el);
              filled++;
            }
          } else {
            setNativeValue(el, inst.value);
            fire(el);
            filled++;
          }
        } catch(e) {}
      });
      return filled;
    },
    args: [instructions]
  }, function(results) {
    if (chrome.runtime.lastError) { toast("Error: " + chrome.runtime.lastError.message); return; }
    var total = (results || []).reduce(function(s, r){ return s + (r && r.result ? r.result : 0); }, 0);
    cb(total);
  });
}

/* ══ GUARDAR POR DOMINIO (modo legado) ════════════════════════ */
function doSavePerDomain() {
  if (!currentDomain) { toast("No hay dominio detectado."); return; }
  var fields = [];
  document.querySelectorAll(".sf-input").forEach(function(inp) {
    if (inp.value.trim()) {
      var idx = parseInt(inp.dataset.idx);
      var sf = scannedFields[idx] || {};
      fields.push({
        index: idx,
        label: sf.label || ("Campo " + idx),
        value: inp.value,
        isSelect: sf.tag === "select"
      });
    }
  });
  if (!fields.length) { toast("Escribe valores antes de guardar."); return; }

  var idx = savedProfiles.findIndex(function(p){ return p.domain === currentDomain; });
  if (idx >= 0) savedProfiles[idx].fields = fields;
  else savedProfiles.push({ id: String(Date.now()), domain: currentDomain, fields: fields });

  chrome.storage.local.set({ sf_profiles: savedProfiles }, function() {
    if (chrome.runtime.lastError) toast("Error al guardar: " + chrome.runtime.lastError.message);
    else { toast("✓ Guardado para " + currentDomain); renderSaved(); }
  });
}

/* ══ LISTA DE PERFILES GUARDADOS ══════════════════════════════ */
function renderSaved() {
  var q = (document.getElementById("search").value || "").toLowerCase();
  var list = document.getElementById("saved-list");
  var show = savedProfiles.filter(function(p){
    return !q || p.domain.toLowerCase().indexOf(q) !== -1;
  });

  if (!show.length) {
    list.innerHTML = '<div class="empty">No hay perfiles guardados.<br>Usa "Guardar perfil para este sitio" en la pestaña Rellenar.</div>';
    return;
  }

  list.innerHTML = "";
  show.forEach(function(p) {
    var card = document.createElement("div");
    card.className = "saved-card";
    card.innerHTML =
      '<div class="saved-icon">' + esc(p.domain[0].toUpperCase()) + '</div>' +
      '<div class="saved-info">' +
        '<div class="saved-domain">' + esc(p.domain) + '</div>' +
        '<div class="saved-fields">' + (p.fields ? p.fields.length : 0) + ' campo(s)</div>' +
      '</div>' +
      '<div class="saved-btns">' +
        '<button class="ibtn fill-btn" data-id="' + esc(p.id) + '" title="Rellenar">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>' +
        '</button>' +
        '<button class="ibtn del del-btn" data-id="' + esc(p.id) + '" title="Eliminar">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>' +
        '</button>' +
      '</div>';
    list.appendChild(card);
  });

  list.querySelectorAll(".fill-btn").forEach(function(btn) {
    btn.addEventListener("click", function() { fillFromSaved(this.dataset.id); });
  });
  list.querySelectorAll(".del-btn").forEach(function(btn) {
    btn.addEventListener("click", function() { delProfile(this.dataset.id); });
  });
}

function fillFromSaved(id) {
  var profile = savedProfiles.find(function(p){ return p.id === id; });
  if (!profile || !activeTab) { toast("Error al rellenar."); return; }
  var instructions = profile.fields.map(function(pf){
    return { index: pf.index, value: pf.value, isSelect: !!pf.isSelect, options: null };
  });
  executeFill(instructions, function(filled){
    toast("✓ Rellenados " + filled + " desde " + profile.domain);
  });
}

function delProfile(id) {
  if (!confirm("¿Eliminar este perfil?")) return;
  savedProfiles = savedProfiles.filter(function(p){ return p.id !== id; });
  chrome.storage.local.set({ sf_profiles: savedProfiles }, function() {
    toast("Perfil eliminado");
    renderSaved();
  });
}

/* ══ HELPERS ═══════════════════════════════════════════════════ */
function toast(msg) {
  var t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("on");
  clearTimeout(t._tid);
  t._tid = setTimeout(function(){ t.classList.remove("on"); }, 2500);
}

function esc(s) {
  return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
