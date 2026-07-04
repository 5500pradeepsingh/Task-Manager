function TaskForm({ taskForm, setTaskForm, onSubmit, users, isAdmin, error }) {
  const updateField = (name, value) => {
    setTaskForm({ ...taskForm, [name]: value });
  };

  return (
    <form className="task-form" onSubmit={onSubmit}>
      <input
        type="text"
        placeholder="Task title"
        value={taskForm.title}
        onChange={(event) => updateField("title", event.target.value)}
        required
      />
      <textarea
        placeholder="Describe scope, blockers, or acceptance criteria"
        value={taskForm.description}
        onChange={(event) => updateField("description", event.target.value)}
      />
      <div className="form-grid">
        <select value={taskForm.status} onChange={(event) => updateField("status", event.target.value)}>
          <option value="todo">To Do</option>
          <option value="in_progress">In Progress</option>
          <option value="done">Done</option>
        </select>
        <select value={taskForm.priority} onChange={(event) => updateField("priority", event.target.value)}>
          <option value="low">Low priority</option>
          <option value="medium">Medium priority</option>
          <option value="high">High priority</option>
        </select>
      </div>
      <div className="form-grid">
        <input type="date" value={taskForm.due_date} onChange={(event) => updateField("due_date", event.target.value)} />
        {isAdmin ? (
          <select value={taskForm.assignee_id} onChange={(event) => updateField("assignee_id", event.target.value)}>
            <option value="">Unassigned</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.username} ({user.role})
              </option>
            ))}
          </select>
        ) : (
          <input type="text" value="Assigned to you" disabled />
        )}
      </div>
      <input type="file" onChange={(event) => updateField("attachment", event.target.files[0] || null)} />
      {error ? <div className="error-banner">{error}</div> : null}
      <button className="primary-btn" type="submit">
        Save Task
      </button>
    </form>
  );
}

export default TaskForm;
