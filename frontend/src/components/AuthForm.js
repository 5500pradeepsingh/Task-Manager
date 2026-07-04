import { useState } from "react";

function AuthForm({ mode, onModeChange, onSubmit, error }) {
  const [formState, setFormState] = useState({
    username: "",
    email: "",
    first_name: "",
    last_name: "",
    password: "",
  });

  const handleChange = (event) => {
    setFormState({ ...formState, [event.target.name]: event.target.value });
  };

  return (
    <section className="auth-card">
      <h2>{mode === "login" ? "Login" : "Create your account"}</h2>
      <p>{mode === "login" ? "Use your credentials to manage tasks." : "Registration creates a standard user account."}</p>

      <form
        className="auth-form"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(formState);
        }}
      >
        <input name="username" placeholder="Username" value={formState.username} onChange={handleChange} required />
        {mode === "register" ? (
          <>
            <input name="email" type="email" placeholder="Email" value={formState.email} onChange={handleChange} />
            <div className="form-grid">
              <input name="first_name" placeholder="First name" value={formState.first_name} onChange={handleChange} />
              <input name="last_name" placeholder="Last name" value={formState.last_name} onChange={handleChange} />
            </div>
          </>
        ) : null}
        <input
          name="password"
          type="password"
          placeholder="Password"
          value={formState.password}
          onChange={handleChange}
          required
        />
        {error ? <div className="error-banner">{error}</div> : null}
        <button className="primary-btn" type="submit">
          {mode === "login" ? "Login" : "Register and Login"}
        </button>
      </form>

      <div className="helper-row">
        <span>{mode === "login" ? "Need an account?" : "Already registered?"}</span>
        <button className="text-btn" type="button" onClick={() => onModeChange(mode === "login" ? "register" : "login")}>
          {mode === "login" ? "Create one" : "Back to login"}
        </button>
      </div>
    </section>
  );
}

export default AuthForm;
