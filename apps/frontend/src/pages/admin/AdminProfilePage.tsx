import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { api, getApiErrorMessage } from '@/lib/api';
import { useAuthUser } from '@/hooks/useQueries';
import { Button } from '@/components/ui/button';
import { Card, Input, Label } from '@/components/ui/primitives';

export function AdminProfilePage() {
  const { data: user } = useAuthUser();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    if (user) {
      setName(user.name);
      setPhone(user.phone || '');
    }
  }, [user]);

  const profileMutation = useMutation({
    mutationFn: async () => api.put('/auth/profile', { name, phone: phone || null }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auth-me'] });
      toast.success('Profile updated');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const passwordMutation = useMutation({
    mutationFn: async () => api.post('/auth/change-password', { currentPassword, newPassword }),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['auth-me'] });
      toast.success('Password changed. Please sign in again.');
      navigate('/admin/login');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  return (
    <div className="space-y-6 w-full">
      <div>
        <h1 className="text-2xl font-display font-bold text-slate-900">Profile & Security</h1>
        <p className="text-sm text-slate-500">Update your administrator details or rotate your password.</p>
      </div>

      <Card className="p-6 space-y-4">
        <h2 className="font-semibold text-slate-900">Account Details</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            profileMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label>Email</Label>
            <Input disabled value={user?.email || ''} className="bg-slate-50" />
          </div>
          <div className="space-y-1.5">
            <Label>Full Name</Label>
            <Input required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Phone</Label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <Button type="submit" disabled={profileMutation.isPending}>Save Profile</Button>
        </form>
      </Card>

      <Card className="p-6 space-y-4">
        <h2 className="font-semibold text-slate-900">Change Password</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            passwordMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label>Current Password</Label>
            <Input type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>New Password</Label>
            <Input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min 8 chars with uppercase, lowercase & number"
            />
          </div>
          <Button type="submit" variant="outline" disabled={passwordMutation.isPending}>
            Update Password
          </Button>
        </form>
      </Card>
    </div>
  );
}
