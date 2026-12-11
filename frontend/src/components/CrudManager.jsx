import { useEffect, useState, useCallback, useMemo } from "react";
import {
  Alert,
  Button,
  Card,
  Form,
  Modal,
  Spinner,
  Table,
} from "react-bootstrap";
import apiClient from "../api/apiClient";
import AppLayout from "./AppLayout";

export default function CrudManager({
  title,
  subtitle,
  endpoint,
  idField,
  fields,
  columns,
  extraActions,
  onLoaded,
}) {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({});
  const [saving, setSaving] = useState(false);

  const singularTitle = title.endsWith("s") ? title.slice(0, -1) : title;

  const buildInitialForm = useCallback(
    (item = null) => {
      const initial = {};
      for (const f of fields) {
        if (item) {
          initial[f.name] = item[f.name] ?? "";
        } else if (f.defaultValue !== undefined) {
          initial[f.name] = f.defaultValue;
        } else if (f.type === "select" && f.options?.length) {
          initial[f.name] = f.options[0].value;
        } else {
          initial[f.name] = "";
        }
      }
      return initial;
    },
    [fields]
  );

  const fetchItems = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiClient.get(endpoint);
      setItems(res.data);
      if (onLoaded) onLoaded(res.data);
    } catch (err) {
      setError(err.response?.data?.error || `Failed to load ${title.toLowerCase()}`);
    } finally {
      setLoading(false);
    }
  }, [endpoint, title, onLoaded]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) =>
      columns.some((col) => String(item[col.key] ?? "").toLowerCase().includes(q))
    );
  }, [items, columns, search]);

  const openCreate = () => {
    setEditingItem(null);
    setFormData(buildInitialForm(null));
    setError("");
    setShowModal(true);
  };

  const openEdit = (item) => {
    setEditingItem(item);
    setFormData(buildInitialForm(item));
    setError("");
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      if (editingItem) {
        await apiClient.put(`${endpoint}/${editingItem[idField]}`, formData);
        setSuccess(`${singularTitle} updated successfully`);
      } else {
        await apiClient.post(endpoint, formData);
        setSuccess(`${singularTitle} added successfully`);
      }
      setShowModal(false);
      await fetchItems();
    } catch (err) {
      setError(err.response?.data?.error || "Could not save record");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm("Are you sure you want to delete this record?")) return;
    setError("");
    setSuccess("");
    try {
      await apiClient.delete(`${endpoint}/${item[idField]}`);
      setSuccess("Deleted successfully");
      await fetchItems();
    } catch (err) {
      setError(err.response?.data?.error || "Could not delete record");
    }
  };

  return (
    <AppLayout title={title} subtitle={subtitle}>
      <div className="stg-card p-3 mb-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
        <Form.Control
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={`Search ${title.toLowerCase()}...`}
          style={{ maxWidth: "300px" }}
        />
        <div className="d-flex flex-wrap gap-2">
          {extraActions && extraActions({ refresh: fetchItems, setError, setSuccess })}
          <Button variant="primary" onClick={openCreate}>
            + Add {singularTitle}
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="danger" dismissible onClose={() => setError("")}>
          {error}
        </Alert>
      )}
      {success && (
        <Alert variant="success" dismissible onClose={() => setSuccess("")}>
          {success}
        </Alert>
      )}

      <Card className="stg-card border-0 overflow-hidden">
        <Card.Body className="p-0">
          {loading ? (
            <div className="text-center py-5">
              <Spinner animation="border" />
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="text-center py-5">
              <p className="text-muted mb-2">
                {items.length === 0
                  ? `No ${title.toLowerCase()} added yet.`
                  : "No matching records found."}
              </p>
              {items.length === 0 && (
                <Button size="sm" variant="outline-primary" onClick={openCreate}>
                  Add your first {singularTitle.toLowerCase()}
                </Button>
              )}
            </div>
          ) : (
            <Table responsive hover className="mb-0 align-middle stg-table">
              <thead>
                <tr>
                  {columns.map((col) => (
                    <th key={col.key}>{col.label}</th>
                  ))}
                  <th style={{ width: "160px" }} className="text-end">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item) => (
                  <tr key={item[idField]}>
                    {columns.map((col) => (
                      <td key={col.key}>
                        {col.render ? col.render(item) : item[col.key] || "-"}
                      </td>
                    ))}
                    <td className="text-end text-nowrap">
                      <Button
                        size="sm"
                        variant="light"
                        className="me-2 border"
                        onClick={() => openEdit(item)}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline-danger"
                        onClick={() => handleDelete(item)}
                      >
                        Delete
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card.Body>
      </Card>

      <Modal show={showModal} onHide={() => setShowModal(false)} centered>
        <Form onSubmit={handleSave}>
          <Modal.Header closeButton className="border-0 pb-0">
            <Modal.Title className="fw-bold">
              {editingItem ? "Edit" : "Add"} {singularTitle}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body className="pt-3">
            {fields.map((f) => (
              <Form.Group className="mb-3" key={f.name}>
                <Form.Label>{f.label}</Form.Label>
                {f.type === "select" ? (
                  <Form.Select
                    value={formData[f.name] ?? ""}
                    required={f.required}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, [f.name]: e.target.value }))
                    }
                  >
                    <option value="">-- Select --</option>
                    {(f.options || []).map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </Form.Select>
                ) : (
                  <Form.Control
                    type={f.type || "text"}
                    value={formData[f.name] ?? ""}
                    min={f.min}
                    placeholder={f.placeholder || ""}
                    required={f.required}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, [f.name]: e.target.value }))
                    }
                  />
                )}
              </Form.Group>
            ))}
          </Modal.Body>
          <Modal.Footer className="border-0 pt-0">
            <Button variant="light" className="border" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Spinner size="sm" /> : "Save"}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </AppLayout>
  );
}
