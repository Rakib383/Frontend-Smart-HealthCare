"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import type { ChangeEvent, FormEvent } from "react"
import { useRouter } from "next/navigation"
import { LoaderCircle, Pencil, Save } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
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
import { updateMyProfile } from "@/services/user.services"

interface ProfileEditorProps {
  name: string
  image: string | null
  contactNumber: string | null
  address: string | null
}

const getInitials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || "U"

const ProfileEditor = ({
  name: initialName,
  image: initialImage,
  contactNumber: initialContactNumber,
  address: initialAddress,
}: ProfileEditorProps) => {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(initialName)
  const [contactNumber, setContactNumber] = useState(initialContactNumber ?? "")
  const [address, setAddress] = useState(initialAddress ?? "")
  const [selectedPhoto, setSelectedPhoto] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | undefined>(initialImage ?? undefined)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    if (previewUrl?.startsWith("blob:")) {
      return () => URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const handleOpenChange = (nextOpen: boolean) => {
    if (isPending) return

    if (nextOpen) {
      setName(initialName)
      setContactNumber(initialContactNumber ?? "")
      setAddress(initialAddress ?? "")
      setSelectedPhoto(null)
      setPreviewUrl(initialImage ?? undefined)
      setErrorMessage(null)
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
    }

    setIsOpen(nextOpen)
  }

  const handlePhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    setSelectedPhoto(file)
    setPreviewUrl(URL.createObjectURL(file))
    setErrorMessage(null)
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorMessage(null)

    const formData = new FormData()
    formData.set("name", name.trim())
    formData.set("contactNumber", contactNumber)
    formData.set("address", address)
    if (selectedPhoto) {
      formData.set("profilePhoto", selectedPhoto)
    }

    startTransition(async () => {
      const result = await updateMyProfile(formData)
      if (!result.success) {
        setErrorMessage(result.message)
        return
      }

      setName(result.data.name)
      setContactNumber(result.data.contactNumber ?? "")
      setAddress(result.data.address ?? "")
      setSelectedPhoto(null)
      setPreviewUrl(result.data.image ?? undefined)
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
      setIsOpen(false)
      router.refresh()
    })
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Edit profile"
        title="Edit profile"
        onClick={() => handleOpenChange(true)}
      >
        <Pencil aria-hidden="true" />
      </Button>
      <DialogContent className="sm:max-w-lg" closeButtonDisabled={isPending}>
        <DialogHeader className="pr-14">
          <DialogTitle>Edit your profile</DialogTitle>
          <DialogDescription>
            Update the contact details and profile photo shown on your account.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <Avatar className="size-20">
                <AvatarImage src={previewUrl} alt={name} />
                <AvatarFallback>{getInitials(name)}</AvatarFallback>
              </Avatar>
              <div className="grid gap-2">
                <Label htmlFor="profile-photo">Profile photo</Label>
                <Input
                  ref={fileInputRef}
                  id="profile-photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoChange}
                  disabled={isPending}
                />
                <p className="text-xs text-muted-foreground">
                  JPG, PNG, or WebP; maximum file size 5 MB.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="profile-name">Full name</Label>
                <Input
                  id="profile-name"
                  name="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                  maxLength={100}
                  required
                  disabled={isPending}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="profile-phone">Phone number</Label>
                <Input
                  id="profile-phone"
                  name="contactNumber"
                  type="tel"
                  value={contactNumber}
                  onChange={(event) => setContactNumber(event.target.value)}
                  autoComplete="tel"
                  maxLength={20}
                  disabled={isPending}
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="profile-address">Address</Label>
              <Input
                id="profile-address"
                name="address"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                autoComplete="street-address"
                maxLength={200}
                disabled={isPending}
              />
            </div>

            {errorMessage && (
              <Alert variant="destructive" role="alert">
                <AlertDescription>{errorMessage}</AlertDescription>
              </Alert>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={isPending}
            >
              Close
            </Button>
            <Button type="submit" disabled={isPending} className="gap-2">
              {isPending ? (
                <LoaderCircle className="animate-spin" aria-hidden="true" />
              ) : (
                <Save aria-hidden="true" />
              )}
              {isPending ? "Saving..." : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default ProfileEditor
