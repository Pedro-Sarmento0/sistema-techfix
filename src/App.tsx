import { FormEvent, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Bell,
  Bot,
  CalendarDays,
  Check,
  CheckCircle2,
  CircleDollarSign,
  ClipboardList,
  Cpu,
  Database,
  Download,
  History,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  RefreshCcw,
  Save,
  Search,
  Send,
  Settings,
  SlidersHorizontal,
  Trash2,
  UserRound,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Admin, AuditEntry } from './api';
import * as api from './api';

type Page = 'dashboard' | 'clientes' | 'atendimentos' | 'agenda' | 'financeiro' | 'alteracoes' | 'configuracoes';
type Plan = 'Básico' | 'Premium';
type ClientStatus = 'Ativo' | 'Atrasado' | 'Suspenso';
type TicketStatus = 'Agendado' | 'Em atendimento' | 'Aguardando peça' | 'Concluído' | 'Cancelado';
type Device = { name: string; type: 'Notebook' | 'Desktop'; brand: string; model: string };
type Client = {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  plan: Plan;
  status: ClientStatus;
  nextPayment: string;
  contractStart: string;
  devices: number;
  equipment: Device[];
  notes: string;
  createdAt: string;
  updatedAt: string;
};
type Ticket = {
  id: string;
  clientId: string;
  client: string;
  device: string;
  type: 'Presencial' | 'Remoto';
  issue: string;
  status: TicketStatus;
  date: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
};
const plans: Record<Plan, { price: number; devices: number }> = {
  Básico: { price: 39.9, devices: 1 },
  Premium: { price: 79.9, devices: 3 },
};

const clientStatuses: ClientStatus[] = ['Ativo', 'Atrasado', 'Suspenso'];
const ticketStatuses: TicketStatus[] = ['Agendado', 'Em atendimento', 'Aguardando peça', 'Concluído', 'Cancelado'];
const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dateInputValue = (date: Date) => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
};
const todayInput = () => dateInputValue(new Date());
const createId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

function parseLocalDate(value: string) {
  if (!value) return null;
  return new Date(value.length === 10 ? `${value}T00:00:00` : value);
}

function formatDate(value: string) {
  const date = parseLocalDate(value);
  return date ? date.toLocaleDateString('pt-BR') : 'Sem data';
}

function formatDateTime(value: string) {
  const date = parseLocalDate(value);
  return date ? date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'Sem data';
}

function formatTime(value: string) {
  const date = parseLocalDate(value);
  return date ? date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '--:--';
}

function formatMonth(value: string) {
  const date = parseLocalDate(value);
  return date ? date.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '').toUpperCase() : '--';
}

function nextPaymentDate(value: string) {
  const base = parseLocalDate(value) ?? new Date();
  base.setMonth(base.getMonth() + 1);
  return dateInputValue(base);
}

function statusClass(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '-');
}

function sortAudit(entries: AuditEntry[]) {
  return [...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function normalizeClient(value: Partial<Client>): Client {
  const equipment: Device[] = Array.isArray(value.equipment)
    ? value.equipment.map(item => ({
        name: item.name || 'Equipamento',
        type: item.type === 'Desktop' ? 'Desktop' : 'Notebook',
        brand: item.brand || '',
        model: item.model || '',
      }))
    : [];
  const now = new Date().toISOString();
  const plan: Plan = value.plan === 'Premium' ? 'Premium' : 'Básico';
  const status = clientStatuses.includes(value.status as ClientStatus) ? (value.status as ClientStatus) : 'Ativo';

  return {
    id: value.id || createId(),
    name: value.name || 'Cliente sem nome',
    email: value.email || '',
    phone: value.phone || '',
    address: value.address || '',
    plan,
    status,
    nextPayment: value.nextPayment || value.contractStart || todayInput(),
    contractStart: value.contractStart || todayInput(),
    devices: equipment.length,
    equipment,
    notes: value.notes || '',
    createdAt: value.createdAt || now,
    updatedAt: value.updatedAt || now,
  };
}

function normalizeTicket(value: Partial<Ticket>, clients: Client[]): Ticket {
  const now = new Date().toISOString();
  const client = clients.find(item => item.id === value.clientId || item.name === value.client);
  const status = ticketStatuses.includes(value.status as TicketStatus) ? (value.status as TicketStatus) : 'Agendado';

  return {
    id: value.id || `#${String(Date.now()).slice(-5)}`,
    clientId: value.clientId || client?.id || '',
    client: value.client || client?.name || 'Cliente não informado',
    device: value.device || '',
    type: value.type === 'Remoto' ? 'Remoto' : 'Presencial',
    issue: value.issue || '',
    status,
    date: value.date || '',
    notes: value.notes || '',
    createdAt: value.createdAt || now,
    updatedAt: value.updatedAt || now,
  };
}

function Header({ eyebrow, title, subtitle, action }: { eyebrow: string; title: string; subtitle: string; action?: ReactNode }) {
  return (
    <div className="page-header">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

function Stat({ icon: Icon, label, value, tone = 'teal' }: { icon: LucideIcon; label: string; value: string; tone?: string }) {
  return (
    <div className="stat">
      <div className={`stat-icon ${tone}`}>
        <Icon size={19} />
      </div>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
    </div>
  );
}

function Empty({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <div className="empty">
      <Icon size={18} />
      {text}
    </div>
  );
}

function Splash() {
  return (
    <main className="splash">
      <div className="brand-mark">TF</div>
      <strong>Conectando ao servidor</strong>
      <span>Preparando clientes, chamados e histórico.</span>
    </main>
  );
}

function Login({ onLogin }: { onLogin: (value: { name: string; email: string; password: string }, isNew: boolean) => Promise<void> }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');

    if (!form.email.includes('@')) return setError('Informe um e-mail válido.');
    if (form.password.length < 12) return setError('A senha precisa ter pelo menos 12 caracteres.');

    if (isNew && !form.name.trim()) return setError('Informe seu nome.');

    setSaving(true);
    try {
      await onLogin(form, isNew);
    } catch (error) {
      setSaving(false);
      setError(error instanceof Error ? error.message : isNew ? 'Não foi possível criar a conta.' : 'Não foi possível entrar.');
    }
  }

  return (
    <main className="login-shell">
      <section className="login-art">
        <div className="brand-mark">TF</div>
        <p className="eyebrow">TECHFIX INFORMÁTICA</p>
        <h1>Gestão técnica com dados salvos.</h1>
        <p className="login-copy">Clientes, chamados, agenda, financeiro e histórico em um painel direto para operar todos os dias.</p>
        <div className="login-art-footer">
          <Database size={16} />
          API protegida e dados no servidor
        </div>
      </section>
      <section className="login-panel">
        <div className="login-box">
          <span className="mobile-brand">TECHFIX</span>
          <h2>{isNew ? 'Criar sua conta' : 'Entrar no painel'}</h2>
          <p>{isNew ? 'Seus clientes ficam separados dos dados de outras contas.' : 'Entre para acessar seus clientes e atendimentos.'}</p>
          <form onSubmit={submit}>
            {isNew && (
              <label>
                Nome completo
                <input required value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} placeholder="Seu nome" />
              </label>
            )}
            <label>
              E-mail
              <input required type="email" value={form.email} onChange={event => setForm({ ...form, email: event.target.value })} placeholder="voce@empresa.com" />
            </label>
            <label>
              Senha
              <input required type="password" value={form.password} onChange={event => setForm({ ...form, password: event.target.value })} placeholder="Mínimo de 12 caracteres" />
            </label>
            {error && (
              <div className="form-error">
                <AlertCircle size={16} />
                {error}
              </div>
            )}
            <button className="primary full" disabled={saving}>
              {saving ? (isNew ? 'Criando conta...' : 'Acessando...') : isNew ? 'Criar conta' : 'Acessar painel'}
              <ArrowRight size={17} />
            </button>
          </form>
          <button className="login-switch" type="button" onClick={() => { setIsNew(!isNew); setError(''); }}>
            {isNew ? 'Já tem uma conta? Entrar' : 'Ainda não tem conta? Criar conta'}
          </button>
          <small>Os dados da conta são protegidos e acessíveis somente após autenticação.</small>
        </div>
      </section>
    </main>
  );
}

function App() {
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState('');
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [users, setUsers] = useState<Admin[]>([]);
  const [page, setPage] = useState<Page>('dashboard');
  const [clients, setClients] = useState<Client[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  useEffect(() => {
    async function boot() {
      try {
        const status = await api.getAuthStatus();
        if (status.authenticated) {
          const saved = await api.getBootstrap<Client | Ticket>();
          setUsers(saved.users);
          setClients(saved.clients as Client[]);
          setTickets(saved.tickets as Ticket[]);
          setAudit(sortAudit(saved.audit));
          setAdmin(saved.admin);
        } else {
          api.setCsrfToken(null);
        }
      } catch (error) {
        if (error instanceof api.ApiError && error.status === 401) {
          api.setCsrfToken(null);
          setAdmin(null);
          setBootError('');
        } else {
          console.error(error);
          setBootError('Não foi possível conectar ao servidor.');
        }
      } finally {
        setBooting(false);
      }
    }

    void boot();
  }, []);

  async function handleLogin(value: { name: string; email: string; password: string }, isNew: boolean) {
    const result = isNew ? await api.register(value.name, value.email, value.password) : await api.login(value.email, value.password);
    const saved = await api.getBootstrap<Client | Ticket>();
    setUsers(saved.users);
    setClients(saved.clients as Client[]);
    setTickets(saved.tickets as Ticket[]);
    setAudit(sortAudit(saved.audit));
    setAdmin(saved.admin || result.admin);
  }

  async function logout() {
    try {
      await api.logout();
    } catch (error) {
      if (!(error instanceof api.ApiError && error.status === 401)) throw error;
    }
    handleSessionExpired();
  }

  function handleSessionExpired() {
    api.setCsrfToken(null);
    setAdmin(null);
    setUsers([]);
    setClients([]);
    setTickets([]);
    setAudit([]);
  }

  async function createUser(value: { name: string; email: string; password: string; role: Admin['role'] }) {
    const result = await api.createUser(value.name, value.email, value.password, value.role);
    setUsers(previous => [...previous, result.user].sort((left, right) => left.name.localeCompare(right.name)));
    setAudit(previous => sortAudit([result.audit, ...previous]));
  }

  async function saveClient(client: Client) {
    const exists = clients.some(item => item.id === client.id);
    const now = new Date().toISOString();
    const saved = normalizeClient({
      ...client,
      devices: client.equipment.length,
      createdAt: client.createdAt || now,
      updatedAt: now,
    });

    const result = await api.saveClient(saved);
    const canonical = normalizeClient({ ...saved, ...result.record });
    setClients(previous => {
      const next = exists ? previous.map(item => (item.id === canonical.id ? canonical : item)) : [...previous, canonical];
      return next.sort((a, b) => a.name.localeCompare(b.name));
    });
    setAudit(previous => sortAudit([result.audit, ...previous]));
  }

  async function deleteClient(client: Client) {
    if (!window.confirm(`Excluir o cliente ${client.name}? Os atendimentos antigos continuarão no histórico.`)) return;
    const result = await api.deleteClient(client.id);
    setClients(previous => previous.filter(item => item.id !== client.id));
    setAudit(previous => sortAudit([result.audit, ...previous]));
  }

  async function saveTicket(ticket: Ticket) {
    const exists = tickets.some(item => item.id === ticket.id);
    const now = new Date().toISOString();
    const client = clients.find(item => item.id === ticket.clientId);
    const saved = normalizeTicket(
      {
        ...ticket,
        client: client?.name ?? ticket.client,
        createdAt: ticket.createdAt || now,
        updatedAt: now,
      },
      clients,
    );

    const result = await api.saveTicket(saved);
    setTickets(previous => {
      const next = exists ? previous.map(item => (item.id === saved.id ? saved : item)) : [...previous, saved];
      return next.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    });
    setAudit(previous => sortAudit([result.audit, ...previous]));
  }

  async function deleteTicket(ticket: Ticket) {
    if (!window.confirm(`Excluir o atendimento ${ticket.id}?`)) return;
    const result = await api.deleteTicket(ticket.id);
    setTickets(previous => previous.filter(item => item.id !== ticket.id));
    setAudit(previous => sortAudit([result.audit, ...previous]));
  }

  async function markClientPaid(client: Client) {
    await saveClient({
      ...client,
      status: 'Ativo',
      nextPayment: nextPaymentDate(client.nextPayment || todayInput()),
    });
  }

  async function exportBackup() {
    const payload = await api.getBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `techfix-backup-${todayInput()}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setAudit(sortAudit(payload.audit));
  }

  async function handleResetMonthlyPlans() {
    if (!confirm('Executar reset mensal dos planos? Isso vai ativar clientes em Atrasado/Suspenso e avançar o próximo pagamento em 1 mês.')) return;
    try {
      const result = await api.resetMonthlyPlans();
      alert(result.message);
      // Recarregar dados do bootstrap
      const payload = await api.getBootstrap<Client>();
      setClients(payload.clients);
      setAudit(sortAudit(payload.audit));
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Erro ao executar reset mensal.');
    }
  }

  if (booting) return <Splash />;

  if (bootError) {
    return (
      <main className="splash">
        <AlertCircle size={28} />
        <strong>Erro no banco de dados</strong>
        <span>{bootError}</span>
      </main>
    );
  }

  if (!admin) return <Login onLogin={handleLogin} />;

  const nav: [Page, LucideIcon, string][] = [
    ['dashboard', LayoutDashboard, 'Dashboard'],
    ['clientes', Users, 'Clientes'],
    ['atendimentos', Wrench, 'Atendimentos'],
    ['agenda', CalendarDays, 'Agenda'],
    ['financeiro', CircleDollarSign, 'Financeiro'],
    ['alteracoes', History, 'Alterações'],
  ];
  const overdueClients = clients.filter(client => client.status === 'Atrasado' || client.status === 'Suspenso');
  const openTickets = tickets.filter(ticket => !['Concluído', 'Cancelado'].includes(ticket.status));
  const notificationCount = overdueClients.length + openTickets.filter(ticket => ticket.status === 'Aguardando peça').length;

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="icon-button mobile-menu" onClick={() => setMobileOpen(!mobileOpen)} aria-label="Abrir menu">
          <Menu size={20} />
        </button>
        <div className="top-brand">
          <div className="brand-mark small">TF</div>
          <strong>
            Techfix <span>Informática</span>
          </strong>
        </div>
        <div className="db-chip" title="Banco protegido no servidor">
          <Database size={15} />
          Servidor protegido
        </div>
        <div className="top-user">
          <UserRound size={16} />
          <span>{admin.name}</span>
          <button onClick={logout} title="Sair">
            <LogOut size={16} />
          </button>
        </div>
        <div className="notification-wrap">
          <button
            className="notification-button"
            onClick={() => setNotificationsOpen(current => !current)}
            aria-label="Abrir notificações"
            title="Notificações"
          >
            <Bell size={17} />
            {notificationCount > 0 && <b>{notificationCount > 9 ? '9+' : notificationCount}</b>}
          </button>
          {notificationsOpen && (
            <div className="notification-popover">
              <div className="notification-head">
                <strong>Notificações</strong>
                <button className="icon-button" onClick={() => setNotificationsOpen(false)} aria-label="Fechar notificações">
                  <X size={16} />
                </button>
              </div>
              {overdueClients.length > 0 && (
                <button onClick={() => { setPage('financeiro'); setNotificationsOpen(false); }}>
                  <AlertCircle size={16} />
                  <span>
                    <strong>{overdueClients.length} mensalidade(s) precisam de atenção</strong>
                    <small>Clientes atrasados ou suspensos</small>
                  </span>
                </button>
              )}
              {openTickets.filter(ticket => ticket.status === 'Aguardando peça').length > 0 && (
                <button onClick={() => { setPage('atendimentos'); setNotificationsOpen(false); }}>
                  <Wrench size={16} />
                  <span>
                    <strong>Chamados aguardando peças</strong>
                    <small>{openTickets.filter(ticket => ticket.status === 'Aguardando peça').length} chamado(s) em espera</small>
                  </span>
                </button>
              )}
              {!notificationCount && (
                <div className="notification-empty">
                  <CheckCircle2 size={20} />
                  Tudo está em ordem
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      <aside className={mobileOpen ? 'sidebar open' : 'sidebar'}>
        <div className="side-label">PAINEL ADMINISTRATIVO</div>
        <nav>
          {nav.map(([key, Icon, label]) => (
            <button
              key={key}
              className={page === key ? 'nav-item active' : 'nav-item'}
              onClick={() => {
                setPage(key);
                setMobileOpen(false);
              }}
            >
              <Icon size={17} />
              {label}
            </button>
          ))}
        </nav>
        <button
          className={page === 'configuracoes' ? 'nav-item active side-bottom' : 'nav-item side-bottom'}
          onClick={() => {
            setPage('configuracoes');
            setMobileOpen(false);
          }}
        >
          <Settings size={17} />
          Configurações
        </button>
      </aside>

      <main className="content">
        {page === 'dashboard' && <Dashboard clients={clients} tickets={tickets} audit={audit} onNavigate={setPage} />}
        {page === 'clientes' && <Clients clients={clients} onSave={saveClient} onDelete={deleteClient} />}
        {page === 'atendimentos' && <Tickets tickets={tickets} clients={clients} onSave={saveTicket} onDelete={deleteTicket} />}
        {page === 'agenda' && <Agenda tickets={tickets} onEdit={saveTicket} clients={clients} />}
        {page === 'financeiro' && <Finance clients={clients} tickets={tickets} onMarkPaid={markClientPaid} onSaveClient={saveClient} />}
        {page === 'alteracoes' && <Changes audit={audit} />}
        {page === 'configuracoes' && <SettingsPage admin={admin} users={users} clients={clients} tickets={tickets} audit={audit} onBackup={exportBackup} onCreateUser={createUser} onResetMonthly={handleResetMonthlyPlans} />}
      </main>
      <AIAssistant clients={clients} onSessionExpired={handleSessionExpired} />
    </div>
  );
}

function Dashboard({ clients, tickets, audit, onNavigate }: { clients: Client[]; tickets: Ticket[]; audit: AuditEntry[]; onNavigate: (page: Page) => void }) {
  const active = clients.filter(client => client.status === 'Ativo');
  const revenue = active.reduce((sum, client) => sum + plans[client.plan].price, 0);
  const openTickets = tickets.filter(ticket => !['Concluído', 'Cancelado'].includes(ticket.status));
  const scheduled = tickets
    .filter(ticket => ticket.status === 'Agendado')
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
    .slice(0, 4);
  const attention = clients.filter(client => client.status !== 'Ativo').slice(0, 5);

  return (
    <>
      <Header
        eyebrow="VISÃO GERAL"
        title="Dashboard"
        subtitle="Resumo operacional com dados protegidos no servidor."
        action={
          <button className="primary" onClick={() => onNavigate('clientes')}>
            <Plus size={17} />
            Cadastrar cliente
          </button>
        }
      />

      <div className="stats-grid">
        <Stat icon={Users} label="Clientes ativos" value={String(active.length)} />
        <Stat icon={CircleDollarSign} label="Receita mensal" value={money(revenue)} tone="green" />
        <Stat icon={Wrench} label="Chamados abertos" value={String(openTickets.length)} tone="orange" />
        <Stat icon={History} label="Alterações salvas" value={String(audit.length)} tone="blue" />
      </div>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-head">
            <h3>Próximos atendimentos</h3>
            <button className="link-button" onClick={() => onNavigate('agenda')}>
              Ver agenda <ArrowRight size={14} />
            </button>
          </div>
          {scheduled.map(ticket => (
            <div className="mini-row" key={ticket.id}>
              <div className="date-box">
                <b>{ticket.date ? parseLocalDate(ticket.date)?.getDate() : '--'}</b>
                <small>{formatMonth(ticket.date)}</small>
              </div>
              <div>
                <strong>{ticket.client}</strong>
                <span>
                  {ticket.device || 'Equipamento não informado'} · {formatTime(ticket.date)}
                </span>
              </div>
              <span className={`status ${statusClass(ticket.status)}`}>{ticket.status}</span>
            </div>
          ))}
          {!scheduled.length && <Empty icon={CalendarDays} text="Nenhum atendimento agendado." />}
        </section>

        <section className="panel">
          <div className="panel-head">
            <h3>Planos contratados</h3>
            <button className="link-button" onClick={() => onNavigate('clientes')}>
              Ver clientes <ArrowRight size={14} />
            </button>
          </div>
          <PlanBar label="Básico" count={clients.filter(client => client.plan === 'Básico').length} total={clients.length} />
          <PlanBar label="Premium" count={clients.filter(client => client.plan === 'Premium').length} total={clients.length} premium />
        </section>
      </div>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-head">
            <h3>Assinaturas com atenção</h3>
            <button className="link-button" onClick={() => onNavigate('financeiro')}>
              Abrir financeiro <ArrowRight size={14} />
            </button>
          </div>
          {attention.map(client => (
            <div className="attention-row" key={client.id}>
              <AlertCircle size={17} />
              <strong>{client.name}</strong>
              <span>
                {client.status} · vencimento {formatDate(client.nextPayment)}
              </span>
            </div>
          ))}
          {!attention.length && <Empty icon={Check} text="Nenhuma assinatura pendente." />}
        </section>

        <section className="panel">
          <div className="panel-head">
            <h3>Últimas alterações</h3>
            <button className="link-button" onClick={() => onNavigate('alteracoes')}>
              Ver histórico <ArrowRight size={14} />
            </button>
          </div>
          {audit.slice(0, 5).map(entry => (
            <div className="audit-mini" key={entry.id}>
              <History size={15} />
              <div>
                <strong>{entry.title}</strong>
                <span>{entry.description}</span>
              </div>
              <small>{formatDateTime(entry.createdAt)}</small>
            </div>
          ))}
          {!audit.length && <Empty icon={History} text="Nenhuma alteração registrada ainda." />}
        </section>
      </div>
    </>
  );
}

function PlanBar({ label, count, total, premium = false }: { label: Plan; count: number; total: number; premium?: boolean }) {
  return (
    <div className="plan-bar">
      <div>
        <span>{label}</span>
        <b>
          {count} cliente{count === 1 ? '' : 's'}
        </b>
      </div>
      <div className="bar">
        <i className={premium ? 'premium' : ''} style={{ width: `${total ? (count / total) * 100 : 0}%` }} />
      </div>
    </div>
  );
}

function Clients({ clients, onSave, onDelete }: { clients: Client[]; onSave: (client: Client) => Promise<void>; onDelete: (client: Client) => Promise<void> }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ClientStatus | 'Todos'>('Todos');
  const [sort, setSort] = useState<'nome' | 'pagamento' | 'status'>('nome');
  const [modalClient, setModalClient] = useState<Client | null | 'new'>(null);

  const visible = useMemo(() => {
    const term = search.toLowerCase();
    const filtered = clients.filter(client => {
      const matchesSearch = [client.name, client.email, client.phone, client.address].some(value => value.toLowerCase().includes(term));
      const matchesStatus = status === 'Todos' || client.status === status;
      return matchesSearch && matchesStatus;
    });
    return [...filtered].sort((left, right) => {
      if (sort === 'pagamento') return left.nextPayment.localeCompare(right.nextPayment);
      if (sort === 'status') return left.status.localeCompare(right.status) || left.name.localeCompare(right.name);
      return left.name.localeCompare(right.name);
    });
  }, [clients, search, sort, status]);

  return (
    <>
      <Header
        eyebrow="CARTEIRA"
        title="Clientes"
        subtitle="Cadastre, edite e acompanhe planos, equipamentos e pagamentos."
        action={
          <button className="primary" onClick={() => setModalClient('new')}>
            <Plus size={17} />
            Cadastrar cliente
          </button>
        }
      />

      <div className="toolbar">
        <div className="search">
          <Search size={17} />
          <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar por nome, e-mail, telefone ou endereço" />
        </div>
        <div className="filter-row">
          <SlidersHorizontal size={16} />
          <select value={status} onChange={event => setStatus(event.target.value as ClientStatus | 'Todos')}>
            <option>Todos</option>
            {clientStatuses.map(item => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <select value={sort} onChange={event => setSort(event.target.value as 'nome' | 'pagamento' | 'status')} aria-label="Ordenar clientes">
            <option value="nome">Nome</option>
            <option value="pagamento">Próximo pagamento</option>
            <option value="status">Status</option>
          </select>
          <span className="result-count">{visible.length} cliente(s)</span>
        </div>
      </div>

      <section className="panel table-panel">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Contato</th>
                <th>Plano</th>
                <th>Status</th>
                <th>Pagamento</th>
                <th>Equipamentos</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {clients.map(client => (
                <tr key={client.id}>
                  <td>
                    <strong>{client.name}</strong>
                    <small>{client.address || 'Endereço não informado'}</small>
                  </td>
                  <td>
                    <span className="inline-info">
                      <Mail size={13} />
                      {client.email || 'Sem e-mail'}
                    </span>
                    <small>
                      <Phone size={12} />
                      {client.phone || 'Sem telefone'}
                    </small>
                  </td>
                  <td>
                    <span className="plan-pill">{client.plan}</span>
                    <small>{money(plans[client.plan].price)}/mês</small>
                  </td>
                  <td>
                    <span className={`status ${statusClass(client.status)}`}>{client.status}</span>
                  </td>
                  <td>{formatDate(client.nextPayment)}</td>
                  <td>
                    <div className="device-count">
                      {client.devices}/{plans[client.plan].devices}
                      <div className="tiny-bar">
                        <i style={{ width: `${Math.min(100, (client.devices / plans[client.plan].devices) * 100)}%` }} />
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="action-group">
                      <button className="icon-button" title="Editar cliente" onClick={() => setModalClient(client)}>
                        <Pencil size={16} />
                      </button>
                      <button className="icon-button danger" title="Excluir cliente" onClick={() => void onDelete(client)}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!visible.length && <Empty icon={Users} text="Nenhum cliente encontrado." />}
      </section>

      {modalClient && (
        <ClientModal
          client={modalClient === 'new' ? null : modalClient}
          onClose={() => setModalClient(null)}
          onSave={async client => {
            await onSave(client);
            setModalClient(null);
          }}
        />
      )}
    </>
  );
}

export function ClientModal({ client, onClose, onSave }: { client: Client | null; onClose: () => void; onSave: (client: Client) => Promise<void> }) {
  const now = new Date().toISOString();
  const [form, setForm] = useState<Client>(
    client ?? {
      id: createId(),
      name: '',
      email: '',
      phone: '',
      address: '',
      plan: 'Básico',
      status: 'Ativo',
      contractStart: todayInput(),
      nextPayment: todayInput(),
      devices: 0,
      equipment: [],
      notes: '',
      createdAt: now,
      updatedAt: now,
    },
  );
  const [deviceForm, setDeviceForm] = useState<Device>({ name: '', type: 'Notebook', brand: '', model: '' });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const savingRef = useRef(false);
  const limit = plans[form.plan].devices;

  function update<K extends keyof Client>(field: K, value: Client[K]) {
    setForm(current => ({ ...current, [field]: value }));
  }

  function addEquipment() {
    if (!deviceForm.name.trim() || form.equipment.length >= limit) return;
    update('equipment', [...form.equipment, { ...deviceForm, name: deviceForm.name.trim() }]);
    setDeviceForm({ name: '', type: 'Notebook', brand: '', model: '' });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (savingRef.current) return;
    savingRef.current = true;
    setSaveError('');
    setSaving(true);
    try {
      await onSave({
        ...form,
        name: form.name.trim(),
        email: form.email.trim(),
        devices: form.equipment.length,
      });
    } catch (error) {
      setSaveError(error instanceof api.ApiError && error.status < 500
        ? error.message
        : 'Não foi possível salvar o cliente. Verifique os dados e tente novamente.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop">
      <form className="modal client-modal" onSubmit={submit}>
        <div className="modal-head">
          <div>
            <span className="eyebrow">{client ? 'EDITAR CLIENTE' : 'NOVO CLIENTE'}</span>
            <h2>{client ? 'Atualizar cliente' : 'Cadastrar cliente'}</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>

        <div className="form-grid">
          <label>
            Nome completo
            <input required value={form.name} onChange={event => update('name', event.target.value)} />
          </label>
          <label>
            E-mail
            <input required type="email" value={form.email} onChange={event => update('email', event.target.value)} />
          </label>
          <label>
            Telefone
            <input value={form.phone} onChange={event => update('phone', event.target.value)} />
          </label>
          <label>
            Endereço
            <input value={form.address} onChange={event => update('address', event.target.value)} />
          </label>
          <label>
            Plano
            <select
              value={form.plan}
              onChange={event => {
                const plan = event.target.value as Plan;
                setForm(current => ({
                  ...current,
                  plan,
                  equipment: current.equipment.slice(0, plans[plan].devices),
                }));
              }}
            >
              <option value="Básico">Básico · {money(plans.Básico.price)}</option>
              <option value="Premium">Premium · {money(plans.Premium.price)}</option>
            </select>
          </label>
          <label>
            Status
            <select value={form.status} onChange={event => update('status', event.target.value as ClientStatus)}>
              {clientStatuses.map(item => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label>
            Início do contrato
            <input required type="date" value={form.contractStart} onChange={event => update('contractStart', event.target.value)} />
          </label>
          <label>
            Próximo pagamento
            <input required type="date" value={form.nextPayment} onChange={event => update('nextPayment', event.target.value)} />
          </label>
        </div>

        <section className="equipment-box">
          <div className="equipment-heading">
            <div>
              <h3>Computadores do cliente</h3>
              <span>
                {form.equipment.length}/{limit} no plano {form.plan}
              </span>
            </div>
          </div>

          {form.equipment.length > 0 && (
            <div className="equipment-list">
              {form.equipment.map((item, index) => (
                <div className="equipment-item" key={`${item.name}-${index}`}>
                  <Cpu size={16} />
                  <span>
                    <strong>{item.name}</strong>
                    <small>
                      {item.type} · {item.brand || 'Marca não informada'} {item.model}
                    </small>
                  </span>
                  <button type="button" className="icon-button" onClick={() => update('equipment', form.equipment.filter((_, itemIndex) => itemIndex !== index))} title="Remover equipamento">
                    <X size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="equipment-fields">
            <input value={deviceForm.name} onChange={event => setDeviceForm({ ...deviceForm, name: event.target.value })} placeholder="Nome do equipamento" />
            <select value={deviceForm.type} onChange={event => setDeviceForm({ ...deviceForm, type: event.target.value as Device['type'] })}>
              <option>Notebook</option>
              <option>Desktop</option>
            </select>
            <input value={deviceForm.brand} onChange={event => setDeviceForm({ ...deviceForm, brand: event.target.value })} placeholder="Marca" />
            <input value={deviceForm.model} onChange={event => setDeviceForm({ ...deviceForm, model: event.target.value })} placeholder="Modelo" />
            <button type="button" className="secondary add-equipment" disabled={form.equipment.length >= limit || !deviceForm.name.trim()} onClick={addEquipment}>
              <Plus size={17} />
              Adicionar
            </button>
          </div>
          {form.equipment.length >= limit && <small className="limit-message">Limite de equipamentos deste plano atingido.</small>}
        </section>

        <label className="notes-field">
          Observações
          <textarea value={form.notes} onChange={event => update('notes', event.target.value)} placeholder="Preferências, histórico rápido ou instruções internas" />
        </label>

        {saveError && (
          <div className="form-error full-field" role="alert">
            <AlertCircle size={16} />
            {saveError}
          </div>
        )}

        <div className="modal-actions">
          <button type="button" className="secondary" onClick={onClose}>
            Cancelar
          </button>
          <button className="primary" disabled={saving}>
            <Save size={17} />
            {saving ? 'Salvando...' : 'Salvar cliente'}
          </button>
        </div>
      </form>
    </div>
  );
}

function Tickets({ tickets, clients, onSave, onDelete }: { tickets: Ticket[]; clients: Client[]; onSave: (ticket: Ticket) => Promise<void>; onDelete: (ticket: Ticket) => Promise<void> }) {
  const [modalTicket, setModalTicket] = useState<Ticket | null | 'new'>(null);
  const [status, setStatus] = useState<TicketStatus | 'Todos'>('Todos');
  const [search, setSearch] = useState('');

  const visible = useMemo(() => {
    const term = search.toLowerCase();
    return tickets.filter(ticket => {
      const matchesSearch = [ticket.id, ticket.client, ticket.device, ticket.issue].some(value => value.toLowerCase().includes(term));
      const matchesStatus = status === 'Todos' || ticket.status === status;
      return matchesSearch && matchesStatus;
    });
  }, [search, status, tickets]);

  return (
    <>
      <Header
        eyebrow="OPERAÇÃO"
        title="Atendimentos"
        subtitle="Abra chamados, atualize status e mantenha a rotina técnica rastreável."
        action={
          <button className="primary" onClick={() => setModalTicket('new')}>
            <Plus size={17} />
            Novo atendimento
          </button>
        }
      />

      <div className="toolbar">
        <div className="search">
          <Search size={17} />
          <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar por cliente, equipamento, chamado ou problema" />
        </div>
        <div className="filter-row">
          <SlidersHorizontal size={16} />
          <select value={status} onChange={event => setStatus(event.target.value as TicketStatus | 'Todos')}>
            <option>Todos</option>
            {ticketStatuses.map(item => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <span className="result-count">{visible.length} chamado(s)</span>
        </div>
      </div>

      <section className="panel table-panel">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Chamado</th>
                <th>Cliente</th>
                <th>Equipamento</th>
                <th>Tipo</th>
                <th>Status</th>
                <th>Agendamento</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {visible.map(ticket => (
                <tr key={ticket.id}>
                  <td>
                    <strong>{ticket.id}</strong>
                    <small>{ticket.issue || 'Sem descrição'}</small>
                  </td>
                  <td>{ticket.client}</td>
                  <td>{ticket.device || 'Não informado'}</td>
                  <td>{ticket.type}</td>
                  <td>
                    <span className={`status ${statusClass(ticket.status)}`}>{ticket.status}</span>
                  </td>
                  <td>{formatDateTime(ticket.date)}</td>
                  <td>
                    <div className="action-group">
                      <button className="icon-button" title="Editar atendimento" onClick={() => setModalTicket(ticket)}>
                        <Pencil size={16} />
                      </button>
                      <button className="icon-button danger" title="Excluir atendimento" onClick={() => void onDelete(ticket)}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!visible.length && <Empty icon={ClipboardList} text="Nenhum atendimento encontrado." />}
      </section>

      {modalTicket && (
        <TicketModal
          ticket={modalTicket === 'new' ? null : modalTicket}
          clients={clients}
          onClose={() => setModalTicket(null)}
          onSave={async ticket => {
            await onSave(ticket);
            setModalTicket(null);
          }}
        />
      )}
    </>
  );
}

function TicketModal({ ticket, clients, onClose, onSave }: { ticket: Ticket | null; clients: Client[]; onClose: () => void; onSave: (ticket: Ticket) => Promise<void> }) {
  const firstClient = clients[0];
  const now = new Date().toISOString();
  const [form, setForm] = useState<Ticket>(
    ticket ?? {
      id: `#${String(Date.now()).slice(-5)}`,
      clientId: firstClient?.id || '',
      client: firstClient?.name || '',
      device: firstClient?.equipment[0]?.name || '',
      type: 'Presencial',
      issue: '',
      status: 'Agendado',
      date: '',
      notes: '',
      createdAt: now,
      updatedAt: now,
    },
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const selectedClient = clients.find(client => client.id === form.clientId);
  const currentDevices = selectedClient?.equipment ?? [];
  const hasUnknownDevice = form.device && !currentDevices.some(device => device.name === form.device);

  function update<K extends keyof Ticket>(field: K, value: Ticket[K]) {
    setForm(current => ({ ...current, [field]: value }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!clients.length) return;
    setSaveError('');
    setSaving(true);
    try {
      await onSave({
        ...form,
        client: selectedClient?.name || form.client,
        issue: form.issue.trim(),
        device: form.device.trim(),
      });
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Não foi possível salvar o chamado.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop">
      <form className="modal" onSubmit={submit}>
        <div className="modal-head">
          <div>
            <span className="eyebrow">{ticket ? 'EDITAR CHAMADO' : 'NOVO CHAMADO'}</span>
            <h2>{ticket ? 'Atualizar atendimento' : 'Solicitar atendimento'}</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Fechar">
            <X size={19} />
          </button>
        </div>

        {clients.length ? (
          <div className="form-grid">
            <label>
              Cliente
              <select
                value={form.clientId}
                onChange={event => {
                  const client = clients.find(item => item.id === event.target.value);
                  setForm(current => ({
                    ...current,
                    clientId: client?.id || '',
                    client: client?.name || '',
                    device: client?.equipment[0]?.name || '',
                  }));
                }}
              >
                {clients.map(client => (
                  <option key={client.id} value={client.id}>
                    {client.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Equipamento
              {currentDevices.length ? (
                <select value={form.device} onChange={event => update('device', event.target.value)}>
                  <option value="">Selecione</option>
                  {hasUnknownDevice && <option value={form.device}>{form.device}</option>}
                  {currentDevices.map(device => (
                    <option key={`${device.name}-${device.model}`} value={device.name}>
                      {device.name} · {device.type}
                    </option>
                  ))}
                </select>
              ) : (
                <input required value={form.device} onChange={event => update('device', event.target.value)} placeholder="Notebook Dell" />
              )}
            </label>
            <label>
              Tipo
              <select value={form.type} onChange={event => update('type', event.target.value as Ticket['type'])}>
                <option>Presencial</option>
                <option>Remoto</option>
              </select>
            </label>
            <label>
              Status
              <select value={form.status} onChange={event => update('status', event.target.value as TicketStatus)}>
                {ticketStatuses.map(item => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label>
              Data agendada
              <input type="datetime-local" value={form.date} onChange={event => update('date', event.target.value)} />
            </label>
            <label className="full-field">
              Problema / descrição
              <textarea required value={form.issue} onChange={event => update('issue', event.target.value)} />
            </label>
            <label className="full-field">
              Observações técnicas
              <textarea value={form.notes} onChange={event => update('notes', event.target.value)} />
            </label>
          </div>
        ) : (
          <Empty icon={Users} text="Cadastre um cliente antes de abrir um atendimento." />
        )}

        {saveError && (
          <div className="form-error full-field">
            <AlertCircle size={16} />
            {saveError}
          </div>
        )}

        <div className="modal-actions">
          <button type="button" className="secondary" onClick={onClose}>
            Cancelar
          </button>
          {clients.length > 0 && (
            <button className="primary" disabled={saving}>
              <Save size={17} />
              {saving ? 'Salvando...' : 'Salvar chamado'}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

function Agenda({ tickets, clients, onEdit }: { tickets: Ticket[]; clients: Client[]; onEdit: (ticket: Ticket) => Promise<void> }) {
  const [editing, setEditing] = useState<Ticket | null>(null);
  const [period, setPeriod] = useState<'todos' | 'hoje' | 'semana'>('todos');
  const today = todayInput();
  const weekEnd = dateInputValue(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
  const scheduled = tickets
    .filter(ticket => {
      if (!['Agendado', 'Em atendimento'].includes(ticket.status)) return false;
      const date = ticket.date?.slice(0, 10);
      if (period === 'hoje') return date === today;
      if (period === 'semana') return Boolean(date && date >= today && date <= weekEnd);
      return true;
    })
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''));

  return (
    <>
      <Header
        eyebrow="ROTINA"
        title="Agenda"
        subtitle="Visualize os próximos atendimentos e ajuste chamados rapidamente."
        action={
          <div className="period-tabs" aria-label="Filtro da agenda">
            <button className={period === 'todos' ? 'active' : ''} onClick={() => setPeriod('todos')}>Todos</button>
            <button className={period === 'hoje' ? 'active' : ''} onClick={() => setPeriod('hoje')}>Hoje</button>
            <button className={period === 'semana' ? 'active' : ''} onClick={() => setPeriod('semana')}>7 dias</button>
          </div>
        }
      />
      <section className="agenda-list">
        {scheduled.map(ticket => (
          <div className="agenda-card" key={ticket.id}>
            <div className="agenda-time">
              <b>{formatTime(ticket.date)}</b>
              <span>{formatDate(ticket.date)}</span>
            </div>
            <div className="agenda-detail">
              <span className={`status ${statusClass(ticket.status)}`}>{ticket.status}</span>
              <h3>{ticket.client}</h3>
              <p>
                <Cpu size={14} /> {ticket.device || 'Equipamento não informado'} · {ticket.issue || 'Sem descrição'}
              </p>
            </div>
            <button className="secondary" onClick={() => setEditing(ticket)}>
              <Pencil size={16} />
              Editar
            </button>
          </div>
        ))}
        {!scheduled.length && (
          <section className="panel">
            <Empty icon={CalendarDays} text="A agenda está vazia." />
          </section>
        )}
      </section>

      {editing && (
        <TicketModal
          ticket={editing}
          clients={clients}
          onClose={() => setEditing(null)}
          onSave={async ticket => {
            await onEdit(ticket);
            setEditing(null);
          }}
        />
      )}
    </>
  );
}

export function AIAssistant({ clients, onSessionExpired }: { clients: Client[]; onSessionExpired: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<api.ChatMessage[]>([
    { role: 'assistant', content: 'Oi! Posso ajudar com clientes, atendimentos, agenda e financeiro. O que você gostaria de saber?' },
  ]);
  const [draft, setDraft] = useState('');
  const [whatsAppClientId, setWhatsAppClientId] = useState('');
  const [loading, setLoading] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [error, setError] = useState('');
  const [pendingRequest, setPendingRequest] = useState<{ message: string; history: api.ChatMessage[] } | null>(null);
  const sendingRef = useRef(false);
  const requestControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const lastMessage = messages[messages.length - 1];
  const latestReply = lastMessage?.role === 'assistant' && messages.length > 1 ? lastMessage.content : '';
  const whatsAppClient = clients.find(client => client.id === whatsAppClientId);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading, isOpen]);

  useEffect(() => {
    if (!loading) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds(current => current + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [loading]);

  async function requestReply(request: { message: string; history: api.ChatMessage[] }) {
    if (sendingRef.current) return;
    sendingRef.current = true;
    const controller = new AbortController();
    requestControllerRef.current = controller;
    setError('');
    setElapsedSeconds(0);
    setLoading(true);
    try {
      const result = await api.chatWithAssistant(request.message, request.history, controller.signal);
      setMessages(previous => [...previous, { role: 'assistant', content: result.reply }]);
      setPendingRequest(null);
      setDraft('');
    } catch (requestError) {
      if (requestError instanceof api.ApiError && requestError.status === 401) onSessionExpired();
      setError(typeof requestError === 'object' && requestError !== null && 'name' in requestError && requestError.name === 'AbortError'
        ? 'Resposta cancelada. Sua pergunta foi mantida; tente novamente.'
        : requestError instanceof Error
          ? requestError.message
          : 'Não foi possível obter uma resposta. Tente novamente.');
    } finally {
      requestControllerRef.current = null;
      sendingRef.current = false;
      setLoading(false);
    }
  }

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || sendingRef.current) return;
    const request = { message, history: messages.slice(1).slice(-8) };
    setPendingRequest(request);
    setMessages(previous => [...previous, { role: 'user', content: message }]);
    await requestReply(request);
  }

  function retryMessage() {
    if (pendingRequest) void requestReply(pendingRequest);
  }

  function openWhatsApp() {
    if (!whatsAppClient || !latestReply) return;
    const phone = whatsAppClient.phone.replace(/\D/g, '');
    if (!phone) {
      setError('Cadastre um telefone com DDD para abrir o WhatsApp.');
      return;
    }
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(latestReply)}`, '_blank', 'noopener,noreferrer');
  }

  return (
    <div className="ai-assistant">
      {isOpen && (
        <section className="ai-assistant-panel" aria-label="Chat com o assistente Techfix">
          <div className="ai-assistant-head">
            <div className="ai-avatar small" aria-hidden="true"><Bot size={19} /></div>
            <div>
              <strong>Chat Techfix</strong>
              <span>Clientes, chamados, agenda e financeiro</span>
            </div>
            <button type="button" className="icon-button" onClick={() => setIsOpen(false)} aria-label="Fechar assistente">
              <X size={17} />
            </button>
          </div>
          <div className="ai-chat-messages" aria-live="polite">
            {messages.map((item, index) => (
              <div className={`ai-chat-message ${item.role}`} key={`${item.role}-${index}`}>
                {item.role === 'assistant' && <Bot size={15} aria-hidden="true" />}
                <p>{item.content}</p>
              </div>
            ))}
            {loading && (
              <div className="ai-chat-typing" role="status">
                <Bot size={15} /> Pensando... {elapsedSeconds} s
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
          {error && (
            <div className="ai-chat-error" role="alert">
              <AlertCircle size={15} />
              <span>{error}</span>
              {pendingRequest && <button type="button" className="secondary compact" onClick={retryMessage}>Tentar novamente</button>}
            </div>
          )}
          {latestReply && (
            <div className="ai-whatsapp-action">
              <label>
                Preparar resposta no WhatsApp
                <select value={whatsAppClientId} onChange={event => setWhatsAppClientId(event.target.value)}>
                  <option value="">Escolha um cliente</option>
                  {clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}
                </select>
              </label>
              <button type="button" className="secondary compact" onClick={openWhatsApp} disabled={!whatsAppClient}>
                <MessageCircle size={15} />
                Abrir WhatsApp
              </button>
            </div>
          )}
          <form className="ai-chat-composer" onSubmit={sendMessage}>
            <textarea
              value={draft}
              onChange={event => setDraft(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              maxLength={1000}
              placeholder="Escreva sua pergunta..."
              aria-label="Escreva sua pergunta"
              rows={2}
              disabled={loading}
            />
            {loading ? (
              <button type="button" className="secondary compact" onClick={() => requestControllerRef.current?.abort()}>
                Cancelar
              </button>
            ) : (
              <button type="submit" className="primary" aria-label="Enviar mensagem" disabled={!draft.trim()}>
                <Send size={17} />
              </button>
            )}
          </form>
          <small className="ai-manual-note">Resumos da conta são enviados à NVIDIA para gerar respostas. Não inclua senhas ou dados sensíveis. WhatsApp só envia após sua confirmação.</small>
        </section>
      )}
      <button
        type="button"
        className="ai-assistant-toggle"
        onClick={() => setIsOpen(current => !current)}
        aria-label={isOpen ? 'Fechar assistente IA' : 'Abrir assistente IA'}
        aria-expanded={isOpen}
      >
        <span className="ai-avatar" aria-hidden="true"><Bot size={27} /></span>
        <span className="ai-assistant-label">Assistente IA</span>
      </button>
    </div>
  );
}

function Finance({ clients, tickets, onMarkPaid, onSaveClient }: { clients: Client[]; tickets: Ticket[]; onMarkPaid: (client: Client) => Promise<void>; onSaveClient: (client: Client) => Promise<void> }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ClientStatus | 'Todos'>('Todos');
  const active = clients.filter(client => client.status === 'Ativo');
  const revenue = active.reduce((sum, client) => sum + plans[client.plan].price, 0);
  const overdue = clients.filter(client => client.status === 'Atrasado');
  const doneTickets = tickets.filter(ticket => ticket.status === 'Concluído');
  const visible = clients.filter(client => {
    const term = search.trim().toLowerCase();
    const matchesSearch = [client.name, client.email, client.phone].some(value => value.toLowerCase().includes(term));
    const matchesStatus = status === 'Todos' || client.status === status;
    return matchesSearch && matchesStatus;
  });

  function exportCsv() {
    const rows = [
      ['Cliente', 'Plano', 'Status', 'Proximo pagamento', 'Mensalidade'],
      ...visible.map(client => [client.name, client.plan, client.status, client.nextPayment, plans[client.plan].price.toFixed(2).replace('.', ',')]),
    ];
    const csv = rows.map(row => row.map(value => `"${String(value).split('"').join('""')}"`).join(';')).join('\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `techfix-financeiro-${todayInput()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <Header
        eyebrow="CONTROLE"
        title="Financeiro"
        subtitle="Mensalidades, inadimplência e ações rápidas de cobrança."
        action={
          <button className="secondary" onClick={exportCsv}>
            <Download size={16} />
            Exportar CSV
          </button>
        }
      />
      <div className="stats-grid">
        <Stat icon={CircleDollarSign} label="Receita recorrente" value={money(revenue)} tone="green" />
        <Stat icon={BadgeCheck} label="Assinaturas ativas" value={String(active.length)} />
        <Stat icon={AlertCircle} label="Clientes atrasados" value={String(overdue.length)} tone="red" />
        <Stat icon={CheckCircle2} label="Serviços concluídos" value={String(doneTickets.length)} tone="blue" />
      </div>

      <div className="toolbar">
        <div className="search">
          <Search size={17} />
          <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar cliente no financeiro" />
        </div>
        <div className="filter-row">
          <SlidersHorizontal size={16} />
          <select value={status} onChange={event => setStatus(event.target.value as ClientStatus | 'Todos')}>
            <option>Todos</option>
            {clientStatuses.map(item => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <span className="result-count">{visible.length} registro(s)</span>
        </div>
      </div>

      <section className="panel finance-list">
        <div className="panel-head">
          <h3>Mensalidades</h3>
          <span className="result-count">{clients.length} registro(s)</span>
        </div>
        {visible.map(client => (
          <div className="finance-row" key={client.id}>
            <div>
              <strong>{client.name}</strong>
              <span>
                {client.plan} · vencimento {formatDate(client.nextPayment)}
              </span>
            </div>
            <strong>{money(plans[client.plan].price)}</strong>
            <span className={`status ${statusClass(client.status)}`}>{client.status}</span>
            <div className="action-group">
              <button className="secondary compact" onClick={() => void onMarkPaid(client)}>
                <RefreshCcw size={15} />
                Pago
              </button>
              <button className="icon-button" title="Marcar em atraso" onClick={() => void onSaveClient({ ...client, status: 'Atrasado' })}>
                <AlertCircle size={16} />
              </button>
            </div>
          </div>
        ))}
        {!visible.length && <Empty icon={CircleDollarSign} text="Nenhuma mensalidade encontrada." />}
      </section>
    </>
  );
}

function Changes({ audit }: { audit: AuditEntry[] }) {
  const [search, setSearch] = useState('');
  const visible = audit.filter(entry => [entry.title, entry.description, entry.actor, entry.action].some(value => value.toLowerCase().includes(search.toLowerCase())));

  return (
    <>
      <Header eyebrow="AUDITORIA" title="Alterações" subtitle="Tudo que for criado, editado, excluído ou exportado fica registrado aqui." />
      <div className="toolbar">
        <div className="search">
          <Search size={17} />
          <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar no histórico" />
        </div>
        <span className="result-count">{visible.length} evento(s)</span>
      </div>
      <section className="panel table-panel">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Quando</th>
                <th>Ação</th>
                <th>Registro</th>
                <th>Detalhe</th>
                <th>Usuário</th>
              </tr>
            </thead>
            <tbody>
              {visible.map(entry => (
                <tr key={entry.id}>
                  <td>{formatDateTime(entry.createdAt)}</td>
                  <td>
                    <span className={`audit-action ${entry.action}`}>{entry.action}</span>
                  </td>
                  <td>
                    <strong>{entry.title}</strong>
                    <small>{entry.entity}</small>
                  </td>
                  <td>{entry.description}</td>
                  <td>{entry.actor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!visible.length && <Empty icon={History} text="Nenhum evento encontrado." />}
      </section>
    </>
  );
}

function SettingsPage({ admin, users, clients, tickets, audit, onBackup, onCreateUser, onResetMonthly }: { admin: Admin; users: Admin[]; clients: Client[]; tickets: Ticket[]; audit: AuditEntry[]; onBackup: () => Promise<void>; onCreateUser: (value: { name: string; email: string; password: string; role: Admin['role'] }) => Promise<void>; onResetMonthly: () => Promise<void> }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'operator' as Admin['role'] });
  const [savingUser, setSavingUser] = useState(false);
  const [userError, setUserError] = useState('');

  async function submitUser(event: FormEvent) {
    event.preventDefault();
    setUserError('');
    if (form.password.length < 12) return setUserError('A senha precisa ter pelo menos 12 caracteres.');
    setSavingUser(true);
    try {
      await onCreateUser(form);
      setForm({ name: '', email: '', password: '', role: 'operator' });
    } catch (error) {
      setUserError(error instanceof Error ? error.message : 'Não foi possível criar o usuário.');
    } finally {
      setSavingUser(false);
    }
  }

  return (
    <>
      <Header
        eyebrow="SISTEMA"
        title="Configurações"
        subtitle="Dados do acesso, banco protegido e backup."
        action={
          <button className="primary" onClick={() => void onBackup()}>
            <Download size={17} />
            Exportar backup
          </button>
        }
      />
      <section className="settings-grid">
        <div className="panel settings-panel">
          <div className="settings-icon">
            <Settings size={21} />
          </div>
          <div>
            <h3>Acesso administrativo</h3>
            <p>O painel está protegido por sessão autenticada no servidor.</p>
          </div>
          <div className="settings-line">
            <span>Nome</span>
            <strong>{admin.name}</strong>
          </div>
          <div className="settings-line">
            <span>E-mail</span>
            <strong>{admin.email}</strong>
          </div>
          <div className="settings-line">
            <span>Senha</span>
            <strong>Hash protegido no servidor</strong>
          </div>
          <div className="settings-line">
            <span>Perfil</span>
            <strong>{admin.role === 'admin' ? 'Administrador' : 'Operador'}</strong>
          </div>
        </div>

        {admin.role === 'admin' && (
          <div className="panel settings-panel">
            <div className="settings-icon">
              <Users size={21} />
            </div>
            <div>
              <h3>Usuários do sistema</h3>
              <p>Crie acessos individuais. As senhas são armazenadas somente como hash.</p>
            </div>
            <form onSubmit={submitUser} className="form-grid">
              <label>
                Nome
                <input required value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} />
              </label>
              <label>
                E-mail
                <input required type="email" value={form.email} onChange={event => setForm({ ...form, email: event.target.value })} />
              </label>
              <label>
                Senha
                <input required type="password" minLength={12} value={form.password} onChange={event => setForm({ ...form, password: event.target.value })} />
              </label>
              <label>
                Perfil
                <select value={form.role} onChange={event => setForm({ ...form, role: event.target.value as Admin['role'] })}>
                  <option value="operator">Operador</option>
                  <option value="admin">Administrador</option>
                </select>
              </label>
              {userError && <div className="form-error full-field"><AlertCircle size={16} />{userError}</div>}
              <button className="primary" disabled={savingUser}>
                <Plus size={17} />
                {savingUser ? 'Criando...' : 'Criar usuário'}
              </button>
            </form>
            <div className="user-list">
              {users.map(user => (
                <div className="settings-line" key={user.id}>
                  <span>{user.name}<small>{user.email}</small></span>
                  <strong>{user.role === 'admin' ? 'Administrador' : 'Operador'}</strong>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="panel settings-panel">
          <div className="settings-icon database">
            <Database size={21} />
          </div>
          <div>
            <h3>Banco de dados</h3>
            <p>Persistência feita no servidor, com autorização em cada operação.</p>
          </div>
          <div className="settings-line">
            <span>Clientes</span>
            <strong>{clients.length}</strong>
          </div>
          <div className="settings-line">
            <span>Atendimentos</span>
            <strong>{tickets.length}</strong>
          </div>
          <div className="settings-line">
            <span>Alterações registradas</span>
            <strong>{audit.length}</strong>
          </div>
          <div className="settings-action">
            <button className="secondary" onClick={onResetMonthly}>
              <RefreshCcw size={17} />
              Reset mensal de planos
            </button>
            <small>Ativa clientes em atraso/suspenso e avança próximo pagamento em 1 mês. Roda automaticamente todo dia 1.</small>
          </div>
        </div>
      </section>
    </>
  );
}

export default App;
