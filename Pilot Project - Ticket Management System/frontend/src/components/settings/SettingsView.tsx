"use client";

import { useState } from "react";
import { Eye, EyeOff, KeyRound, Loader2, ShieldCheck, User as UserIcon } from "lucide-react";
import { toast } from "sonner";
import { updatePasswordAction, updateProfileAction } from "@/actions/auth.action";
import { useAuthStore } from "@/store/useAuthStore";
import type { User } from "@/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface SettingsViewProps {
  user: User;
}

const PROVIDER_LABELS: Record<NonNullable<User["authProvider"]>, string> = {
  LOCAL: "Email & Password",
  GOOGLE: "Google Sign-In",
  BOTH: "Google + Password",
};

export function SettingsView({ user }: SettingsViewProps) {
  const setUser = useAuthStore((state) => state.setUser);

  const [name, setName] = useState(user.name);
  const [isSavingName, setIsSavingName] = useState(false);

  const [hasPassword, setHasPassword] = useState(Boolean(user.hasPassword));
  const [authProvider, setAuthProvider] = useState(user.authProvider ?? "LOCAL");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  const initials = user.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  async function handleProfileSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      toast.error("Name must be at least 2 characters.");
      return;
    }

    setIsSavingName(true);
    const res = await updateProfileAction(trimmed);
    setIsSavingName(false);

    if (!res.success || !res.user) {
      toast.error(res.error ?? "Failed to update name");
      return;
    }

    setUser(res.user);
    toast.success("Profile updated");
  }

  async function handlePasswordSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New password and confirm password do not match.");
      return;
    }

    setIsSavingPassword(true);
    const res = await updatePasswordAction({
      ...(hasPassword ? { currentPassword } : {}),
      newPassword,
    });
    setIsSavingPassword(false);

    if (!res.success || !res.user) {
      toast.error(res.error ?? "Failed to update password");
      return;
    }

    setHasPassword(true);
    if (res.user.authProvider) setAuthProvider(res.user.authProvider);
    setUser(res.user);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    toast.success(
      hasPassword
        ? "Password updated successfully"
        : "Password set! You can now log in with email & password too."
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-foreground">
          Account Settings
        </h1>
        <p className="text-xs text-muted-foreground">
          Update your profile name and manage your sign-in password.
        </p>
      </div>

      {/* Profile Card */}
      <Card className="overflow-hidden border-border p-0 gap-0">
        <CardHeader className="border-b border-border bg-muted/30 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UserIcon className="h-4 w-4 text-primary" />
              <CardTitle className="text-xs font-semibold uppercase tracking-wide">
                Profile
              </CardTitle>
            </div>
            <div className="flex items-center gap-1.5">
              <Badge variant="outline" className="text-[10px]">
                {PROVIDER_LABELS[authProvider]}
              </Badge>
              <Badge variant="secondary" className="gap-1 text-[10px]">
                <ShieldCheck className="h-3 w-3 text-primary" />
                {user.role}
              </Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4 space-y-4">
          <div className="flex items-center gap-3">
            <Avatar className="h-12 w-12">
              {user.avatarUrl && (
                <AvatarImage
                  src={user.avatarUrl}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                />
              )}
              <AvatarFallback className="bg-primary/15 text-sm font-semibold text-primary">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground truncate">{name || user.name}</p>
              <p className="text-xs text-muted-foreground truncate">{user.email}</p>
            </div>
          </div>

          <form onSubmit={handleProfileSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="settings-name" className="text-xs">
                Full Name
              </Label>
              <Input
                id="settings-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="settings-email" className="text-xs">
                Email Address
              </Label>
              <Input
                id="settings-email"
                value={user.email}
                disabled
                className="h-9 text-xs bg-muted/40"
              />
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                disabled={isSavingName || name.trim() === user.name}
                className="h-8 gap-1.5 text-xs"
              >
                {isSavingName && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Name
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Password Card */}
      <Card className="overflow-hidden border-border p-0 gap-0">
        <CardHeader className="border-b border-border bg-muted/30 px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-primary" />
              <CardTitle className="text-xs font-semibold uppercase tracking-wide">
                {hasPassword ? "Change Password" : "Set a Password"}
              </CardTitle>
            </div>
            <button
              type="button"
              onClick={() => setShowPasswords((p) => !p)}
              className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
            >
              {showPasswords ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" /> Hide
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" /> Show
                </>
              )}
            </button>
          </div>
          <CardDescription className="text-[11px] pt-1">
            {hasPassword
              ? "Update your password. Both Google Sign-In and email/password will continue to work if linked."
              : "You signed in with Google. Setting a password is optional and lets you also sign in with email & password."}
          </CardDescription>
        </CardHeader>

        <CardContent className="p-4">
          <form onSubmit={handlePasswordSubmit} className="space-y-3">
            {hasPassword && (
              <div className="space-y-1.5">
                <Label htmlFor="current-password" className="text-xs">
                  Current Password
                </Label>
                <Input
                  id="current-password"
                  type={showPasswords ? "text" : "password"}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  className="h-9 text-xs"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="new-password" className="text-xs">
                New Password
              </Label>
              <Input
                id="new-password"
                type={showPasswords ? "text" : "password"}
                placeholder="Minimum 8 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={8}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirm-password" className="text-xs">
                Confirm New Password
              </Label>
              <Input
                id="confirm-password"
                type={showPasswords ? "text" : "password"}
                placeholder="Re-enter new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={8}
                className="h-9 text-xs"
              />
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                disabled={isSavingPassword || !newPassword || !confirmPassword}
                className="h-8 gap-1.5 text-xs"
              >
                {isSavingPassword && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {hasPassword ? "Update Password" : "Set Password"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
