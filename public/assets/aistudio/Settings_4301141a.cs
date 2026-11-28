using System.CodeDom.Compiler;
using System.Configuration;
using System.Diagnostics;
using System.Runtime.CompilerServices;

namespace STM8Burn.Properties;

[CompilerGenerated]
[GeneratedCode("Microsoft.VisualStudio.Editors.SettingsDesigner.SettingsSingleFileGenerator", "16.2.0.0")]
internal sealed class Settings : ApplicationSettingsBase
{
	private static Settings defaultInstance = (Settings)(object)SettingsBase.Synchronized((SettingsBase)(object)new Settings());

	public static Settings Default => defaultInstance;

	[UserScopedSetting]
	[DebuggerNonUserCode]
	[DefaultSettingValue("0")]
	public long InternetTime
	{
		get
		{
			return (long)((SettingsBase)this)["InternetTime"];
		}
		set
		{
			((SettingsBase)this)["InternetTime"] = value;
		}
	}

	[UserScopedSetting]
	[DebuggerNonUserCode]
	[DefaultSettingValue("0")]
	public long NetTime
	{
		get
		{
			return (long)((SettingsBase)this)["NetTime"];
		}
		set
		{
			((SettingsBase)this)["NetTime"] = value;
		}
	}

	[UserScopedSetting]
	[DebuggerNonUserCode]
	[DefaultSettingValue("0")]
	public int UserCount
	{
		get
		{
			return (int)((SettingsBase)this)["UserCount"];
		}
		set
		{
			((SettingsBase)this)["UserCount"] = value;
		}
	}

	[UserScopedSetting]
	[DebuggerNonUserCode]
	[DefaultSettingValue("STM8S105x6")]
	public string McuType
	{
		get
		{
			return (string)((SettingsBase)this)["McuType"];
		}
		set
		{
			((SettingsBase)this)["McuType"] = value;
		}
	}

	[UserScopedSetting]
	[DebuggerNonUserCode]
	[DefaultSettingValue("0")]
	public byte LanguageType
	{
		get
		{
			return (byte)((SettingsBase)this)["LanguageType"];
		}
		set
		{
			((SettingsBase)this)["LanguageType"] = value;
		}
	}

	[UserScopedSetting]
	[DebuggerNonUserCode]
	[DefaultSettingValue("True")]
	public bool FirstBoot
	{
		get
		{
			return (bool)((SettingsBase)this)["FirstBoot"];
		}
		set
		{
			((SettingsBase)this)["FirstBoot"] = value;
		}
	}

	[UserScopedSetting]
	[DebuggerNonUserCode]
	[DefaultSettingValue("0")]
	public long BaseTime
	{
		get
		{
			return (long)((SettingsBase)this)["BaseTime"];
		}
		set
		{
			((SettingsBase)this)["BaseTime"] = value;
		}
	}

	[UserScopedSetting]
	[DebuggerNonUserCode]
	[DefaultSettingValue("32310564")]
	public string pa
	{
		get
		{
			return (string)((SettingsBase)this)["pa"];
		}
		set
		{
			((SettingsBase)this)["pa"] = value;
		}
	}
}
