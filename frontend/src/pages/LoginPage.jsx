import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Container, Card, Form, Button, Alert, Spinner } from "react-bootstrap";
import { useAuth } from "../context/AuthContext";
import { IconCalendar, IconExternal } from "../components/Icons";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(username, password);
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.error || "Could not reach the server");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="stg-login-bg d-flex align-items-center py-5">
      <Container className="d-flex flex-column align-items-center">
        <div className="d-flex align-items-center gap-2 mb-4">
          <span className="stg-brand-mark" style={{ width: 42, height: 42 }}>
            <IconCalendar size={20} />
          </span>
          <div>
            <h5 className="mb-0 fw-bold">Timetable Studio</h5>
            <small className="text-muted">Smart Academic Scheduler</small>
          </div>
        </div>

        <Card style={{ width: "100%", maxWidth: "410px" }} className="stg-card border-0 p-2">
          <Card.Body className="p-4">
            <h4 className="fw-bold mb-1">Welcome back</h4>
            <p className="text-muted mb-4" style={{ fontSize: "0.9rem" }}>
              Sign in with your administrator credentials
            </p>
            {error && <Alert variant="danger">{error}</Alert>}
            <Form onSubmit={handleSubmit}>
              <Form.Group className="mb-3">
                <Form.Label>Username</Form.Label>
                <Form.Control
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter username"
                  required
                />
              </Form.Group>
              <Form.Group className="mb-4">
                <Form.Label>Password</Form.Label>
                <Form.Control
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  required
                />
              </Form.Group>
              <Button type="submit" className="w-100 py-2" disabled={loading}>
                {loading ? <Spinner size="sm" /> : "Sign in"}
              </Button>
            </Form>

            <hr className="my-4 opacity-25" />
            <div className="text-center">
              <Link
                to="/view"
                className="d-inline-flex align-items-center gap-2 text-decoration-none fw-semibold"
                style={{ fontSize: "0.86rem", color: "var(--stg-primary)" }}
              >
                <IconExternal size={15} />
                <span>View Published Timetables (Student / Teacher)</span>
              </Link>
            </div>
          </Card.Body>
        </Card>
      </Container>
    </div>
  );
}
