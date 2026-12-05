const menuToggle = document.querySelector("#menuToggle");
const mainNav = document.querySelector("#mainNav");
const dropdownItem = document.querySelector(".has-dropdown");
const dropdownTrigger = document.querySelector(".nav-trigger");
const searchForm = document.querySelector("#searchForm");
const searchInput = document.querySelector("#siteSearch");
const searchMessage = document.querySelector("#searchMessage");
const sidebar = document.querySelector(".intro-sidebar");
const sidebarMark = document.querySelector(".sidebar-mark");

// Atualiza ano do rodapé
const yearEl = document.querySelector("#year");
if (yearEl) yearEl.textContent = new Date().getFullYear();

// Sider lateral interativo
if (sidebarMark && sidebar) {
  sidebarMark.addEventListener("click", () => {
    const isOpen = sidebar.classList.toggle("is-open");
    sidebarMark.setAttribute("aria-expanded", String(isOpen));
  });
}

// Menu mobile
if (menuToggle && mainNav) {
  menuToggle.addEventListener("click", () => {
    const isOpen = mainNav.classList.toggle("mobile-open");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? "Fechar menu" : "Abrir menu");
  });
}

// Dropdown de Serviços
if (dropdownTrigger && dropdownItem) {
  dropdownTrigger.addEventListener("click", () => {
    const isOpen = dropdownItem.classList.toggle("open");
    dropdownTrigger.setAttribute("aria-expanded", String(isOpen));
  });
}

// Índice de páginas para a barra de pesquisa navegar direto para a página certa
const siteRoutes = [
  { keywords: ["peeling", "quimico", "superficial", "medio", "mancha", "manchas", "renovacao"], url: "servico-peeling.html", label: "Peeling químico superficial e médio" },
  { keywords: ["inducao", "percutanea", "ativo", "ativos", "microagulhamento", "colageno", "cicatriz"], url: "servico-inducao.html", label: "Indução percutânea de ativo" },
  { keywords: ["toxina", "botulinica", "botox", "ruga", "rugas", "expressao", "testa"], url: "servico-toxina.html", label: "Toxina botulínica" },
  { keywords: ["capilar", "barba", "cabelo", "queda", "couro cabeludo", "fios"], url: "servico-terapia-capilar.html", label: "Terapia capilar e barba" },
  { keywords: ["intradermoterapia", "gerenciamento", "rejuvenescimento", "mesoterapia", "hidratacao"], url: "servico-intradermoterapia.html", label: "Intradermoterapia facial e gerenciamento de pele" },
  { keywords: ["combinada", "integrado", "protocolo"], url: "servico-terapia-combinada.html", label: "Terapia combinada" },
  { keywords: ["duvida", "duvidas", "faq", "pergunta", "perguntas"], url: "duvidas-frequentes.html", label: "Dúvidas frequentes" },
  { keywords: ["priscilla", "quem sou", "historia", "enfermeira", "sobre"], url: "quem-sou-eu.html", label: "Quem sou eu? (História da Priscilla)" },
  { keywords: ["agenda", "agendar", "agendamento", "horario", "consulta", "avaliacao"], url: "agendamento.html", label: "Agenda Virtual" },
  { keywords: ["login", "entrar", "conta", "cadastro", "usuario", "paciente"], url: "login.html", label: "Página de Login" }
];

function normalize(value) {
  return value.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function showSearchMessage(message) {
  if (!searchMessage) return;
  searchMessage.textContent = message;
  searchMessage.classList.add("visible");
  window.clearTimeout(showSearchMessage.timeout);
  showSearchMessage.timeout = window.setTimeout(() => searchMessage.classList.remove("visible"), 4000);
}

if (searchForm && searchInput) {
  searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const raw = searchInput.value.trim();
    const term = normalize(raw);
    if (!term) {
      showSearchMessage("Digite um serviço ou tema para pesquisar (ex.: peeling, toxina, barba, login).");
      searchInput.focus();
      return;
    }

    // 1. Verifica se bate com uma página específica do site
    const routeMatch = siteRoutes.find((r) => r.keywords.some((k) => term.includes(k) || k.includes(term)));
    if (routeMatch) {
      showSearchMessage(`Abrindo página: ${routeMatch.label}...`);
      setTimeout(() => {
        window.location.href = routeMatch.url;
      }, 450);
      return;
    }

    // 2. Caso contrário, procura no texto da página atual
    const searchable = [...document.querySelectorAll("main h1, main h2, main h3, main p, main summary, main li, main a")];
    const match = searchable.find((el) => normalize(el.textContent).includes(term));
    if (match) {
      const section = match.closest("section, article, details") || match;
      if (section.tagName === "DETAILS") section.open = true;
      section.scrollIntoView({ behavior: "smooth", block: "center" });
      showSearchMessage(`Encontramos conteúdo sobre “${raw}” nesta página.`);
    } else {
      showSearchMessage(`Não encontramos “${raw}”. Tente “peeling”, “indução”, “toxina”, “capilar”, “intradermoterapia” ou “agenda”.`);
    }
  });

  // Em telas pequenas, o botão abre o campo de busca
  searchForm.querySelector("button").addEventListener("click", (event) => {
    if (window.matchMedia("(max-width: 760px)").matches && !searchForm.classList.contains("search-open")) {
      event.preventDefault();
      searchForm.classList.add("search-open");
      searchInput.focus();
    }
  });
}

// ==========================================
// LÓGICA DA PÁGINA DE AGENDA VIRTUAL
// ==========================================
const monthLabel = document.querySelector("#calendarMonth");
const calendarDays = document.querySelector("#calendarDays");
const selectedDateLabel = document.querySelector("#selectedDateLabel");
const timeSlots = document.querySelector("#timeSlots");
const bookingForm = document.querySelector("#bookingForm");
const bookingResult = document.querySelector("#bookingResult");
const bookingService = document.querySelector("#bookingService");

if (calendarDays && monthLabel && bookingForm) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let visibleMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  let selectedDate = null;
  let selectedTime = "";
  let availabilityRequest = 0;
  const maximumMonth = new Date(today.getFullYear(), today.getMonth() + 5, 1);

  // Pré-seleciona o serviço se vier pela URL (?servico=...)
  const params = new URLSearchParams(window.location.search);
  const preselected = params.get("servico");
  if (preselected && bookingService) {
    const normPre = normalize(preselected);
    for (const opt of bookingService.options) {
      if (opt.value && (normalize(opt.value).includes(normPre) || normPre.includes(normalize(opt.value)))) {
        bookingService.value = opt.value;
        break;
      }
    }
  }

  function isSameDate(a, b) {
    return Boolean(a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate());
  }

  function formatDate(date, options = { day: "numeric", month: "long", year: "numeric" }) {
    return new Intl.DateTimeFormat("pt-BR", options).format(date);
  }

  function renderCalendar() {
    monthLabel.textContent = formatDate(visibleMonth, { month: "long", year: "numeric" });
    calendarDays.replaceChildren();

    const firstWeekday = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1).getDay();
    const mondayOffset = (firstWeekday + 6) % 7;
    const daysInMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 0).getDate();

    for (let i = 0; i < mondayOffset; i += 1) {
      const blank = document.createElement("span");
      blank.className = "calendar-day is-empty";
      blank.setAttribute("aria-hidden", "true");
      calendarDays.append(blank);
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const date = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), day);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "calendar-day";
      button.textContent = String(day);
      button.setAttribute("aria-label", formatDate(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
      button.setAttribute("aria-pressed", String(isSameDate(date, selectedDate)));
      // Domingos desabilitados ou datas passadas
      if (date < today || date.getDay() === 0) button.disabled = true;
      if (isSameDate(date, selectedDate)) button.classList.add("is-selected");
      button.addEventListener("click", () => {
        selectedDate = date;
        selectedTime = "";
        renderCalendar();
        renderTimes();
        bookingResult.classList.remove("visible");
      });
      calendarDays.append(button);
    }

    const monthBefore = visibleMonth.getFullYear() < today.getFullYear() ||
      (visibleMonth.getFullYear() === today.getFullYear() && visibleMonth.getMonth() <= today.getMonth());
    const monthAfterLimit = visibleMonth.getFullYear() > maximumMonth.getFullYear() ||
      (visibleMonth.getFullYear() === maximumMonth.getFullYear() && visibleMonth.getMonth() >= maximumMonth.getMonth());
    document.querySelector("#prevMonth").disabled = monthBefore;
    document.querySelector("#nextMonth").disabled = monthAfterLimit;
  }

  async function renderTimes() {
    const requestId = ++availabilityRequest;
    timeSlots.replaceChildren();
    if (!selectedDate) {
      selectedDateLabel.textContent = "Escolha uma data no calendário";
      const helper = document.createElement("span");
      helper.className = "slot-helper";
      helper.textContent = "Selecione um dia útil ou sábado para visualizar os horários.";
      timeSlots.append(helper);
      return;
    }

    selectedDateLabel.textContent = formatDate(selectedDate, { weekday: "short", day: "numeric", month: "short" });
    const dateKey = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, "0")}-${String(selectedDate.getDate()).padStart(2, "0")}`;
    const helper = document.createElement("span");
    helper.className = "slot-helper";
    helper.textContent = "Carregando horários disponíveis...";
    timeSlots.append(helper);

    try {
      const availabilityParams = new URLSearchParams({ date: dateKey });
      if (bookingService.value) availabilityParams.set("service", bookingService.value);
      const response = await fetch(`/api/availability?${availabilityParams}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível carregar os horários.");
      if (requestId !== availabilityRequest) return;
      timeSlots.replaceChildren();
      if (result.slots.length === 0) {
        const empty = document.createElement("span");
        empty.className = "slot-helper";
        empty.textContent = "Não há horários disponíveis nesta data.";
        timeSlots.append(empty);
        return;
      }

      result.slots.forEach(({ time, booked }) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "time-slot";
      button.textContent = time;
      button.setAttribute("aria-pressed", String(selectedTime === time));
      button.disabled = booked;
      if (booked) button.setAttribute("aria-label", `${time}, indisponível`);
      if (selectedTime === time) button.classList.add("is-selected");
      button.addEventListener("click", () => {
        selectedTime = time;
        renderTimes();
        bookingResult.classList.remove("visible");
      });
      timeSlots.append(button);
      });
    } catch (error) {
      if (requestId !== availabilityRequest) return;
      timeSlots.replaceChildren();
      const message = document.createElement("span");
      message.className = "slot-helper";
      message.textContent = error.message || "Não foi possível carregar horários. Tente novamente.";
      timeSlots.append(message);
    }
  }

  document.querySelector("#prevMonth").addEventListener("click", () => {
    if (document.querySelector("#prevMonth").disabled) return;
    visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() - 1, 1);
    renderCalendar();
  });

  document.querySelector("#nextMonth").addEventListener("click", () => {
    if (document.querySelector("#nextMonth").disabled) return;
    visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 1);
    renderCalendar();
  });

  bookingService.addEventListener("change", () => {
    selectedTime = "";
    if (selectedDate) renderTimes();
  });

  bookingForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const clientName = document.querySelector("#bookingName")?.value.trim() || "Cliente";
    const clientPhone = document.querySelector("#bookingPhone")?.value.trim() || "";

    if (!bookingService.value) {
      bookingService.focus();
      bookingResult.textContent = "Por favor, selecione o serviço desejado.";
    } else if (!selectedDate) {
      bookingResult.textContent = "Escolha uma data no calendário para continuar.";
    } else if (!selectedTime) {
      bookingResult.textContent = "Selecione um dos horários disponíveis para continuar.";
    } else {
      bookingResult.textContent = "Enviando solicitação...";
      bookingResult.classList.add("visible");
      const dateKey = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, "0")}-${String(selectedDate.getDate()).padStart(2, "0")}`;
      try {
        const response = await fetch("/api/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: clientName,
            phone: clientPhone,
            service: bookingService.value,
            date: dateKey,
            time: selectedTime
          })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Não foi possível registrar a solicitação.");
        bookingResult.textContent = `Solicitação #${result.requestId} registrada para ${formatDate(selectedDate)} às ${selectedTime}. Aguarde a confirmação da clínica.`;
        selectedTime = "";
        renderTimes();
      } catch (error) {
        bookingResult.textContent = error.message || "Não foi possível registrar a solicitação. Tente novamente.";
      }
    }
    bookingResult.classList.add("visible");
  });

  renderCalendar();
  renderTimes();
}

// ==========================================
// LÓGICA DA PÁGINA DE LOGIN E CADASTRO
// ==========================================
const tabLoginBtn = document.querySelector("#tabLoginBtn");
const tabRegisterBtn = document.querySelector("#tabRegisterBtn");
const loginForm = document.querySelector("#loginForm");
const registerForm = document.querySelector("#registerForm");
const authFeedback = document.querySelector("#authFeedback");
const forgotPassLink = document.querySelector("#forgotPassLink");

if (tabLoginBtn && tabRegisterBtn && loginForm && registerForm) {
  tabLoginBtn.addEventListener("click", () => {
    tabLoginBtn.classList.add("active");
    tabRegisterBtn.classList.remove("active");
    loginForm.style.display = "block";
    registerForm.style.display = "none";
    authFeedback.classList.remove("visible");
  });

  tabRegisterBtn.addEventListener("click", () => {
    tabRegisterBtn.classList.add("active");
    tabLoginBtn.classList.remove("active");
    registerForm.style.display = "block";
    loginForm.style.display = "none";
    authFeedback.classList.remove("visible");
  });

  async function sendAuthRequest(endpoint, payload) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Não foi possível concluir o acesso.");
    return result;
  }

  function showAuthFeedback(message, linkText, linkHref, canLogout = false) {
    authFeedback.replaceChildren();
    authFeedback.append(document.createTextNode(message));
    if (linkText) {
      const link = document.createElement("a");
      link.href = linkHref;
      link.textContent = linkText;
      link.style.cssText = "text-decoration:underline; font-weight:700; margin-left:6px;";
      authFeedback.append(link);
    }
    if (canLogout) {
      const logoutButton = document.createElement("button");
      logoutButton.type = "button";
      logoutButton.className = "text-link";
      logoutButton.textContent = "Sair";
      logoutButton.style.cssText = "border:0; background:transparent; cursor:pointer; margin-left:10px;";
      logoutButton.addEventListener("click", async () => {
        try {
          const response = await fetch("/api/auth/logout", { method: "POST" });
          if (!response.ok) throw new Error("Não foi possível encerrar a sessão.");
          showAuthFeedback("Sessão encerrada.");
        } catch (error) {
          showAuthFeedback(error.message || "Não foi possível encerrar a sessão.");
        }
      });
      authFeedback.append(logoutButton);
    }
    authFeedback.classList.add("visible");
  }

  async function loadPatientBookings() {
    try {
      const response = await fetch("/api/bookings/mine");
      if (!response.ok) return;
      const { bookings } = await response.json();
      const heading = document.createElement("strong");
      heading.textContent = "Seus agendamentos";
      const list = document.createElement("ul");
      list.style.cssText = "margin:8px 0 0; padding-left:18px;";
      if (bookings.length === 0) {
        const item = document.createElement("li");
        item.textContent = "Você ainda não tem solicitações de agendamento.";
        list.append(item);
      } else {
        bookings.forEach((booking) => {
          const item = document.createElement("li");
          item.textContent = `${booking.dateTime} · ${booking.service} · ${booking.status}`;
          list.append(item);
        });
      }
      authFeedback.append(document.createElement("br"), heading, list);
    } catch {}
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = document.querySelector("#loginEmail").value.trim();
    const password = document.querySelector("#loginPassword").value;
    try {
      const { user } = await sendAuthRequest("/api/auth/login", { email, password });
      showAuthFeedback(`Bem-vinda(o), ${user.name}! Acesso autenticado.`, "Ir para Agenda Virtual ↗", "agendamento.html", true);
      await loadPatientBookings();
    } catch (error) {
      showAuthFeedback(error.message || "Não foi possível entrar. Tente novamente.");
    }
  });

  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const name = document.querySelector("#regName").value.trim();
    const phone = document.querySelector("#regPhone").value.trim();
    const email = document.querySelector("#regEmail").value.trim();
    const password = document.querySelector("#regPassword").value;
    try {
      const { user } = await sendAuthRequest("/api/auth/register", { name, phone, email, password });
      showAuthFeedback(`Cadastro criado com sucesso, ${user.name}!`, "Agendar avaliação ↗", "agendamento.html", true);
      registerForm.reset();
      await loadPatientBookings();
    } catch (error) {
      showAuthFeedback(error.message || "Não foi possível criar o cadastro. Tente novamente.");
    }
  });

  fetch("/api/auth/me")
    .then((response) => response.ok ? response.json() : null)
    .then(async (result) => {
      if (result?.user) {
        showAuthFeedback(`Você está conectada(o) como ${result.user.name}.`, "Ir para Agenda Virtual ↗", "agendamento.html", true);
        await loadPatientBookings();
      }
    })
    .catch(() => {});

  if (forgotPassLink) {
    forgotPassLink.addEventListener("click", (event) => {
      event.preventDefault();
      authFeedback.textContent = "Informe seu e-mail no campo acima e entre em contato com a recepção da clínica para redefinir sua senha.";
      authFeedback.classList.add("visible");
    });
  }
}
