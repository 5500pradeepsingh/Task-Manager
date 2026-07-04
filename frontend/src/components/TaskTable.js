function TaskTable({ tasks, loading, onEdit, onDelete }) {
  if (loading) {
    return <p className="muted">Loading tasks...</p>;
  }

  if (!tasks.length) {
    return <p className="muted">No tasks matched the current filters.</p>;
  }

  return (
    <table className="task-table">
      <thead>
        <tr>
          <th>Task</th>
          <th>Status</th>
          <th>Priority</th>
          <th>Owner / Assignee</th>
          <th>Due</th>
          <th>Attachment</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        {tasks.map((task) => (
          <tr key={task.id}>
            <td>
              <strong>{task.title}</strong>
              <p className="muted">{task.description || "No description provided."}</p>
            </td>
            <td>
              <span className="status-badge">{task.status.replaceAll("_", " ")}</span>
            </td>
            <td>
              <span className={`priority-badge ${task.priority}`}>{task.priority}</span>
            </td>
            <td>
              <strong>{task.owner?.username || "Unknown owner"}</strong>
              <p className="muted">{task.assignee?.username || "Unassigned"}</p>
            </td>
            <td>{task.due_date || "No due date"}</td>
            <td>
              {task.attachment_url ? (
                <a href={task.attachment_url} target="_blank" rel="noreferrer">
                  View file
                </a>
              ) : (
                <span className="muted">None</span>
              )}
            </td>
            <td>
              <div className="table-actions">
                <button className="ghost-btn" onClick={() => onEdit(task)}>
                  Edit
                </button>
                <button className="danger-btn" onClick={() => onDelete(task.id)}>
                  Delete
                </button>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default TaskTable;
