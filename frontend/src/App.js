import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import "./App.css";

import AuthForm from "./components/AuthForm";
import NotificationPanel from "./components/NotificationPanel";
import TaskForm from "./components/TaskForm";
import TaskTable from "./components/TaskTable";

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || "http://localhost:8000/api";

const defaultFilters = {
  search: "",
  status: "",
  priority: "",
  completed: "",
  ordering: "-created_at",
};

const emptyTask = {
  title: "",
  description: "",
  status: "todo",
  priority: "medium",
  due_date: "",
  assignee_id: "",
  attachment: null,
};

function App() {
  const [tokens, setTokens] = useState(() => {
    const stored = localStorage.getItem("taskManagerTokens");
    return stored ? JSON.parse(stored) : null;
  });
  const [currentUser, setCurrentUser] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [users, setUsers] = useState([]);
  const [filters, setFilters] = useState(defaultFilters);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ count: 0, next: null, previous: null });
  const [notifications, setNotifications] = useState([]);
  const [taskForm, setTaskForm] = useState(emptyTask);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [authMode, setAuthMode] = useState("login");
  const [authError, setAuthError] = useState("");
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [notificationLoading, setNotificationLoading] = useState(false);

  const resetTaskForm = useCallback(() => {
    setEditingTaskId(null);
    setTaskForm(emptyTask);
  }, []);

  const getAuthConfig = useCallback(
    (extra = {}) => ({
      ...extra,
      headers: {
        ...(extra.headers || {}),
        ...(tokens?.access ? { Authorization: `Bearer ${tokens.access}` } : {}),
      },
    }),
    [tokens]
  );

  const logout = useCallback(() => {
    localStorage.removeItem("taskManagerTokens");
    setTokens(null);
    setCurrentUser(null);
    setTasks([]);
    setUsers([]);
    setNotifications([]);
    setPage(1);
    resetTaskForm();
  }, [resetTaskForm]);

  const fetchCurrentUser = useCallback(async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/auth/me/`, getAuthConfig());
      setCurrentUser(response.data);
    } catch (error) {
      logout();
    }
  }, [getAuthConfig, logout]);

  const fetchUsers = useCallback(async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/users/`, getAuthConfig());
      setUsers(response.data.results || response.data);
    } catch (error) {
      setUsers([]);
    }
  }, [getAuthConfig]);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page,
        ...filters,
      };
      Object.keys(params).forEach((key) => {
        if (params[key] === "") {
          delete params[key];
        }
      });
      const response = await axios.get(`${API_BASE_URL}/tasks/`, getAuthConfig({ params }));
      setTasks(response.data.results);
      setPagination({
        count: response.data.count,
        next: response.data.next,
        previous: response.data.previous,
      });
    } catch (error) {
      setTasks([]);
    } finally {
      setLoading(false);
    }
  }, [filters, getAuthConfig, page]);

  const fetchNotifications = useCallback(async () => {
    setNotificationLoading(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/notifications/`, getAuthConfig());
      setNotifications(response.data);
    } catch (error) {
      setNotifications([]);
    } finally {
      setNotificationLoading(false);
    }
  }, [getAuthConfig]);

  useEffect(() => {
    if (!tokens?.access) {
      return;
    }
    localStorage.setItem("taskManagerTokens", JSON.stringify(tokens));
    fetchCurrentUser();
  }, [fetchCurrentUser, tokens]);

  useEffect(() => {
    if (!currentUser) {
      return;
    }
    fetchTasks();
    if (currentUser.role === "admin") {
      fetchUsers();
    }
  }, [currentUser, fetchTasks, fetchUsers]);

  useEffect(() => {
    if (!currentUser) {
      return;
    }
    fetchNotifications();
    const interval = setInterval(() => {
      fetchNotifications();
    }, 3000);
    return () => clearInterval(interval);
  }, [currentUser, fetchNotifications]);

  const handleAuth = async (payload) => {
    setAuthError("");
    try {
      if (authMode === "register") {
        await axios.post(`${API_BASE_URL}/auth/register/`, payload);
      }
      const response = await axios.post(`${API_BASE_URL}/auth/login/`, {
        username: payload.username,
        password: payload.password,
      });
      setTokens(response.data);
    } catch (error) {
      const responseData = error.response?.data;
      const message =
        responseData?.detail ||
        (responseData && typeof responseData === "object"
          ? Object.entries(responseData)
            .map(([field, value]) => `${field}: ${Array.isArray(value) ? value.join(" ") : value}`)
            .join(" ")
          : null) ||
        "Authentication failed. Please check your details.";
      setAuthError(message);
    }
  };

  const handleTaskSubmit = async (event) => {
    event.preventDefault();
    setFormError("");

    const formData = new FormData();
    formData.append("title", taskForm.title);
    formData.append("description", taskForm.description);
    formData.append("status", taskForm.status);
    formData.append("priority", taskForm.priority);

    if (taskForm.due_date) {
      formData.append("due_date", taskForm.due_date);
    }
    if (taskForm.attachment) {
      formData.append("attachment", taskForm.attachment);
    }
    if (currentUser?.role === "admin" && taskForm.assignee_id) {
      formData.append("assignee_id", taskForm.assignee_id);
    }

    try {
      if (editingTaskId) {
        await axios.patch(
          `${API_BASE_URL}/tasks/${editingTaskId}/`,
          formData,
          getAuthConfig({ headers: { "Content-Type": "multipart/form-data" } })
        );
      } else {
        await axios.post(
          `${API_BASE_URL}/tasks/`,
          formData,
          getAuthConfig({ headers: { "Content-Type": "multipart/form-data" } })
        );
      }
      resetTaskForm();
      fetchTasks();
      fetchNotifications();
    } catch (error) {
      const firstError = error.response?.data
        ? Object.values(error.response.data).flat().join(" ")
        : "Task save failed.";
      setFormError(firstError);
    }
  };

  const handleEdit = (task) => {
    setEditingTaskId(task.id);
    setTaskForm({
      title: task.title,
      description: task.description || "",
      status: task.status,
      priority: task.priority,
      due_date: task.due_date || "",
      assignee_id: task.assignee?.id || "",
      attachment: null,
    });
  };

  const handleDelete = async (taskId) => {
    await axios.delete(`${API_BASE_URL}/tasks/${taskId}/`, getAuthConfig());
    if (tasks.length === 1 && page > 1) {
      setPage((current) => current - 1);
      return;
    }
    fetchTasks();
  };

  const handleMarkNotificationRead = async (notificationId) => {
    await axios.post(`${API_BASE_URL}/notifications/${notificationId}/mark_read/`, null, getAuthConfig());
    fetchNotifications();
  };

  if (!tokens?.access || !currentUser) {
    return (
      <div className="shell">
        <div className="hero-panel">
          <div className="hero-copy">
            <h1>Task Management System</h1>
          </div>
          <AuthForm
            mode={authMode}
            onModeChange={setAuthMode}
            onSubmit={handleAuth}
            error={authError}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Welcome back</p>
          <h1>Task Operations Hub</h1>
        </div>
        <div className="topbar-actions">
          <div className="user-pill">
            <strong>{currentUser.username}</strong>
            <span>{currentUser.role}</span>
          </div>
          <button className="ghost-btn" onClick={logout}>
            Logout
          </button>
        </div>
      </header>

      <main className="dashboard-grid">
        <div className="sidebar-stack">
          <section className="panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Create and update</p>
                <h2>{editingTaskId ? "Edit Task" : "New Task"}</h2>
              </div>
              {editingTaskId ? (
                <button className="ghost-btn" onClick={resetTaskForm}>
                  Cancel edit
                </button>
              ) : null}
            </div>
            <TaskForm
              taskForm={taskForm}
              setTaskForm={setTaskForm}
              onSubmit={handleTaskSubmit}
              users={users}
              isAdmin={currentUser.role === "admin"}
              error={formError}
            />
          </section>

          <NotificationPanel
            notifications={notifications}
            onMarkRead={handleMarkNotificationRead}
            loading={notificationLoading}
          />
        </div>

        <section className="panel panel-wide">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Visibility and control</p>
              <h2>Tasks</h2>
            </div>
            <a className="docs-link" href={`${API_BASE_URL}/docs/`} target="_blank" rel="noreferrer">
              Swagger Docs
            </a>
          </div>

          <div className="filters">
            <input
              type="search"
              placeholder="Search title, description, owner, assignee"
              value={filters.search}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, search: event.target.value });
              }}
            />
            <select
              value={filters.status}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, status: event.target.value });
              }}
            >
              <option value="">All status</option>
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="done">Done</option>
            </select>
            <select
              value={filters.priority}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, priority: event.target.value });
              }}
            >
              <option value="">All priority</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
            <select
              value={filters.completed}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, completed: event.target.value });
              }}
            >
              <option value="">All completion</option>
              <option value="true">Completed</option>
              <option value="false">Open</option>
            </select>
          </div>

          <TaskTable
            tasks={tasks}
            loading={loading}
            onEdit={handleEdit}
            onDelete={handleDelete}
            isAdmin={currentUser.role === "admin"}
          />

          <div className="pagination-bar">
            <span>{pagination.count} total tasks</span>
            <div className="pagination-actions">
              <button className="ghost-btn" disabled={!pagination.previous} onClick={() => setPage(page - 1)}>
                Previous
              </button>
              <span>Page {page}</span>
              <button className="ghost-btn" disabled={!pagination.next} onClick={() => setPage(page + 1)}>
                Next
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
