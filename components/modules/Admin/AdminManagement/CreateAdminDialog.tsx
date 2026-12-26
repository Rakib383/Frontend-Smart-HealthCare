"use client"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "@/components/ui/toast"
import { createAdmin } from "@/services/admin.services"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Eye, EyeOff, LoaderCircle } from "lucide-react"
import { useState, type FormEvent } from "react"
import { z } from "zod"

const createAdminSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Enter the admin's full name (at least 2 characters).")
    .max(100, "Name must be at most 100 characters."),
  email: z.email("Enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password must be at most 128 characters."),
  contactNumber: z.string().trim().refine(
    (value) => value.length === 0 || (value.length >= 11 && value.length <= 14),
    "Contact number must be 11–14 characters, or left blank.",
  ),
  address: z.string().trim().max(200, "Address must be at most 200 characters."),
})

type CreateAdminValues = z.infer<typeof createAdminSchema>

const INITIAL_VALUES: CreateAdminValues = {
  name: "",
  email: "",
  password: "",
  contactNumber: "",
  address: "",
}

interface CreateAdminDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export default function CreateAdminDialog({ open, onOpenChange }: CreateAdminDialogProps) {
  const queryClient = useQueryClient()
  const [values, setValues] = useState<CreateAdminValues>(INITIAL_VALUES)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof CreateAdminValues, string>>>({})
  const [formError, setFormError] = useState("")
  const [showPassword, setShowPassword] = useState(false)

  const createMutation = useMutation({
    mutationFn: async (parsed: CreateAdminValues) => {
      const result = await createAdmin({
        password: parsed.password,
        admin: {
          name: parsed.name.trim(),
          email: parsed.email.trim(),
          ...(parsed.contactNumber.trim() ? { contactNumber: parsed.contactNumber.trim() } : {}),
          ...(parsed.address.trim() ? { address: parsed.address.trim() } : {}),
        },
      })
      if (!result.success) {
        throw new Error(result.message)
      }
      return result.data
    },
    onSuccess: async (created, variables) => {
      await queryClient.invalidateQueries({ queryKey: ["admins"] })
      const adminName = created?.name?.trim() || variables.name.trim() || "The new admin"
      setValues(INITIAL_VALUES)
      setFieldErrors({})
      setFormError("")
      setShowPassword(false)
      onOpenChange(false)
      toast.add({
        title: "Admin account created",
        description: `${adminName} has been added as an admin. Their login details have been sent to their email.`,
        type: "success",
      })
    },
    onError: (error) => {
      setFormError(error instanceof Error ? error.message : "Could not create admin account.")
    },
  })

  const updateField = (field: keyof CreateAdminValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }))
    setFieldErrors((current) => ({ ...current, [field]: undefined }))
    setFormError("")
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (createMutation.isPending) return
    if (!nextOpen) {
      setValues(INITIAL_VALUES)
      setFieldErrors({})
      setFormError("")
      setShowPassword(false)
    }
    onOpenChange(nextOpen)
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parsed = createAdminSchema.safeParse(values)
    if (!parsed.success) {
      const nextErrors: Partial<Record<keyof CreateAdminValues, string>> = {}
      for (const issue of parsed.error.issues) {
        const field = issue.path[0]
        if (typeof field === "string" && field in values) {
          nextErrors[field as keyof CreateAdminValues] ??= issue.message
        }
      }
      setFieldErrors(nextErrors)
      return
    }

    setFieldErrors({})
    setFormError("")
    createMutation.mutate(parsed.data)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg" closeButtonDisabled={createMutation.isPending}>
        <DialogHeader>
          <DialogTitle>Create admin account</DialogTitle>
          <DialogDescription>
            Add a new admin user. They will be prompted to update their password after signing in.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} noValidate className="space-y-4 p-5">
          {formError && (
            <Alert variant="destructive">
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="create-admin-name">Full name</Label>
            <Input
              id="create-admin-name"
              placeholder="e.g. Ayesha Rahman"
              value={values.name}
              onChange={(event) => updateField("name", event.target.value)}
              disabled={createMutation.isPending}
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={fieldErrors.name ? "create-admin-name-error" : undefined}
            />
            {fieldErrors.name && (
              <p id="create-admin-name-error" className="text-sm text-destructive" role="alert">
                {fieldErrors.name}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="create-admin-email">Email</Label>
            <Input
              id="create-admin-email"
              type="email"
              placeholder="admin@healora.com"
              value={values.email}
              onChange={(event) => updateField("email", event.target.value)}
              disabled={createMutation.isPending}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? "create-admin-email-error" : undefined}
            />
            {fieldErrors.email && (
              <p id="create-admin-email-error" className="text-sm text-destructive" role="alert">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="create-admin-password">Temporary password</Label>
            <div className="relative">
              <Input
                id="create-admin-password"
                type={showPassword ? "text" : "password"}
                placeholder="At least 8 characters"
                value={values.password}
                onChange={(event) => updateField("password", event.target.value)}
                disabled={createMutation.isPending}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password ? "create-admin-password-error" : undefined}
                className="pr-10"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => setShowPassword((visible) => !visible)}
                className="absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground"
              >
                {showPassword
                  ? <EyeOff className="size-4" aria-hidden="true" />
                  : <Eye className="size-4" aria-hidden="true" />}
              </Button>
            </div>
            {fieldErrors.password && (
              <p id="create-admin-password-error" className="text-sm text-destructive" role="alert">
                {fieldErrors.password}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="create-admin-contact">Contact number (optional)</Label>
              <Input
                id="create-admin-contact"
                placeholder="01712345678"
                value={values.contactNumber}
                onChange={(event) => updateField("contactNumber", event.target.value)}
                disabled={createMutation.isPending}
                aria-invalid={Boolean(fieldErrors.contactNumber)}
                aria-describedby={fieldErrors.contactNumber ? "create-admin-contact-error" : undefined}
              />
              {fieldErrors.contactNumber && (
                <p id="create-admin-contact-error" className="text-sm text-destructive" role="alert">
                  {fieldErrors.contactNumber}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="create-admin-address">Address (optional)</Label>
              <Input
                id="create-admin-address"
                placeholder="Dhaka, Bangladesh"
                value={values.address}
                onChange={(event) => updateField("address", event.target.value)}
                disabled={createMutation.isPending}
                aria-invalid={Boolean(fieldErrors.address)}
                aria-describedby={fieldErrors.address ? "create-admin-address-error" : undefined}
              />
              {fieldErrors.address && (
                <p id="create-admin-address-error" className="text-sm text-destructive" role="alert">
                  {fieldErrors.address}
                </p>
              )}
            </div>
          </div>

          <DialogFooter className="border-t pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={createMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createMutation.isPending}
              className="bg-emerald-800 text-white hover:bg-emerald-900"
            >
              {createMutation.isPending && (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              )}
              Create admin
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
