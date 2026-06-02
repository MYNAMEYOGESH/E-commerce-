import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { UserPlus, Edit2, ShieldAlert, Key, Check, X, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';

interface Employee {
  id: number;
  name: string;
  email: string;
  role: string;
  is_active: number;
  created_at: string;
}

export const EmployeeList: React.FC = () => {
  const { token } = useAuth();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'employee' as 'admin' | 'employee'
  });

  const fetchEmployees = async () => {
    try {
      const res = await fetch('/api/admin/employees', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setEmployees(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingEmployee ? `/api/admin/employees/${editingEmployee.id}` : '/api/admin/employees';
    const method = editingEmployee ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });

      if (res.ok) {
        setShowModal(false);
        setEditingEmployee(null);
        setFormData({ name: '', email: '', password: '', role: 'employee' });
        fetchEmployees();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeactivate = async (id: number) => {
    if (!confirm('Are you sure you want to deactivate this employee?')) return;
    try {
      await fetch(`/api/admin/employees/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchEmployees();
    } catch (err) {
      console.error(err);
    }
  };

  const handleResetPassword = async (id: number) => {
    const newPassword = prompt('Enter new password:');
    if (!newPassword) return;
    try {
      await fetch(`/api/admin/employees/${id}/reset-password`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ password: newPassword })
      });
      alert('Password reset successfully');
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) return <div className="p-12 text-center"><Loader2 className="animate-spin mx-auto text-gold" size={48} /></div>;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex justify-between items-center mb-12">
        <div>
          <h2 className="text-3xl font-serif text-stone-900">Employee Management</h2>
          <p className="text-stone-500 italic">Manage staff accounts and permissions</p>
        </div>
        <button
          onClick={() => {
            setEditingEmployee(null);
            setFormData({ name: '', email: '', password: '', role: 'employee' });
            setShowModal(true);
          }}
          className="bg-stone-900 text-white px-6 py-3 rounded-full flex items-center space-x-2 hover:bg-terracotta transition-colors"
        >
          <UserPlus size={20} />
          <span className="font-semibold uppercase tracking-wider text-sm">Add New Employee</span>
        </button>
      </div>

      <div className="bg-white rounded-3xl shadow-sm border border-stone-100 overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-stone-50 border-b border-stone-100">
              <th className="px-8 py-5 text-xs font-bold uppercase tracking-widest text-stone-500">Name</th>
              <th className="px-8 py-5 text-xs font-bold uppercase tracking-widest text-stone-500">Email</th>
              <th className="px-8 py-5 text-xs font-bold uppercase tracking-widest text-stone-500">Role</th>
              <th className="px-8 py-5 text-xs font-bold uppercase tracking-widest text-stone-500">Status</th>
              <th className="px-8 py-5 text-xs font-bold uppercase tracking-widest text-stone-500 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-50">
            {employees.map((emp) => (
              <tr key={emp.id} className="hover:bg-stone-50/50 transition-colors">
                <td className="px-8 py-5 font-medium text-stone-900">{emp.name}</td>
                <td className="px-8 py-5 text-stone-600">{emp.email}</td>
                <td className="px-8 py-5">
                  <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest ${emp.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                    {emp.role}
                  </span>
                </td>
                <td className="px-8 py-5">
                  {emp.is_active ? (
                    <span className="flex items-center text-green-600 text-xs font-bold uppercase tracking-widest">
                      <Check size={14} className="mr-1" /> Active
                    </span>
                  ) : (
                    <span className="flex items-center text-red-400 text-xs font-bold uppercase tracking-widest">
                      <X size={14} className="mr-1" /> Inactive
                    </span>
                  )}
                </td>
                <td className="px-8 py-5 text-right space-x-3">
                  <button
                    onClick={() => {
                      setEditingEmployee(emp);
                      setFormData({ name: emp.name, email: emp.email, password: '', role: emp.role as any });
                      setShowModal(true);
                    }}
                    className="p-2 text-stone-400 hover:text-gold transition-colors"
                  >
                    <Edit2 size={18} />
                  </button>
                  <button
                    onClick={() => handleResetPassword(emp.id)}
                    className="p-2 text-stone-400 hover:text-blue-500 transition-colors"
                  >
                    <Key size={18} />
                  </button>
                  {emp.is_active ? (
                    <button
                      onClick={() => handleDeactivate(emp.id)}
                      className="p-2 text-stone-400 hover:text-red-500 transition-colors"
                    >
                      <ShieldAlert size={18} />
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl"
          >
            <div className="bg-stone-900 p-8 text-white">
              <h3 className="text-2xl font-serif">{editingEmployee ? 'Edit Employee' : 'Add New Employee'}</h3>
            </div>
            <form onSubmit={handleSubmit} className="p-8 space-y-6">
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-stone-500">Full Name</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-gold/50"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-stone-500">Email Address</label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-gold/50"
                />
              </div>
              {!editingEmployee && (
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-stone-500">Password</label>
                  <input
                    type="password"
                    required
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-gold/50"
                  />
                </div>
              )}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-stone-500">Role</label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value as any })}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-gold/50 bg-white"
                >
                  <option value="employee">Employee</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="flex space-x-4 pt-4">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 px-6 py-3 rounded-xl border border-stone-200 font-semibold text-stone-600 hover:bg-stone-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-6 py-3 rounded-xl bg-terracotta text-white font-semibold hover:bg-stone-900 transition-colors"
                >
                  {editingEmployee ? 'Save Changes' : 'Create Account'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
};
