import Ionicons from "@expo/vector-icons/Ionicons";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import {
  Alert,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { colors, fonts } from "@/constants/theme";

type Props = {
  petName: string;
  photoUri: string | null;
  caption: string;
  onPhotoChange: (uri: string | null) => void;
  onCaptionChange: (text: string) => void;
};

export function MemoryCard({
  petName,
  photoUri,
  caption,
  onPhotoChange,
  onCaptionChange,
}: Props) {
  const [captionHeight, setCaptionHeight] = useState(48);

  const [pickingPhoto, setPickingPhoto] = useState(false);

  const pickPhoto = async (source: "camera" | "gallery") => {
    if (pickingPhoto) return;
    setPickingPhoto(true);
    try {
      if (source === "camera") {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          Alert.alert("Camera access needed", "Allow camera access to take a memory photo.",
            permission.canAskAgain ? [{ text: "OK" }] : [
              { text: "Cancel", style: "cancel" },
              { text: "Open settings", onPress: () => { void Linking.openSettings().catch(() => Alert.alert("Unable to open settings")); } },
            ]);
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      };
      const result = source === "camera"
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
      if (!result.canceled && result.assets[0]?.uri) onPhotoChange(result.assets[0].uri);
    } catch {
      Alert.alert("Unable to add photo", "Please try again or choose a photo from your gallery.");
    } finally {
      setPickingPhoto(false);
    }
  };

  return (
    <View style={styles.card}>
      {photoUri ? (
        <View>
          <Image source={{ uri: photoUri }} style={styles.photo} />
          <Pressable
            style={styles.remove}
            onPress={() => onPhotoChange(null)}
            accessibilityRole="button"
            accessibilityLabel="Remove photo"
          >
            <Ionicons name="close" size={18} color="#FFFFFF" />
          </Pressable>
        </View>
      ) : (
        <View style={styles.photoActions}>
          <Pressable style={[styles.addPhoto, pickingPhoto && styles.disabled]}
            onPress={() => void pickPhoto("camera")} disabled={pickingPhoto}
            accessibilityRole="button" accessibilityLabel="Take photo">
            <Ionicons name="camera-outline" size={24} color={colors.primary} />
            <Text style={styles.addPhotoText}>Take photo</Text>
          </Pressable>
          <Pressable style={[styles.addPhoto, pickingPhoto && styles.disabled]}
            onPress={() => void pickPhoto("gallery")} disabled={pickingPhoto}
            accessibilityRole="button" accessibilityLabel="Choose photo from gallery">
            <Ionicons name="images-outline" size={24} color={colors.primary} />
            <Text style={styles.addPhotoText}>Choose photo</Text>
          </Pressable>
        </View>
      )}
      <View style={styles.captionField}>
        <Text style={styles.captionLabel}>Caption</Text>
        <TextInput
          value={caption}
          onChangeText={onCaptionChange}
          placeholder={`Description`}
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Caption"
          multiline
          scrollEnabled={false}
          onContentSizeChange={(event) =>
            setCaptionHeight(Math.max(48, event.nativeEvent.contentSize.height))
          }
          style={[styles.caption, { height: captionHeight }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    gap: 12,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  photoActions: { flexDirection: "row", gap: 10 },
  disabled: { opacity: 0.5 },
  addPhoto: {
    flex: 1,
    minHeight: 84,
    padding: 8,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  addPhotoText: {
    textAlign: "center",
    fontSize: 14,
    fontFamily: fonts.subheading,
    color: colors.primary,
  },
  photo: { width: "100%", aspectRatio: 4 / 3, borderRadius: 14 },
  captionField: { gap: 6 },
  captionLabel: {
    fontSize: 15,
    fontFamily: fonts.subheading,
    color: colors.text,
  },
  remove: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  caption: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.border,
    fontSize: 15,
    color: colors.text,
    textAlignVertical: "top",
  },
});
